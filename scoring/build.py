"""Offline pipeline: features -> detectors -> risk -> overpay -> data/processed/scored/ (read by the API).

Usage: python -m scoring.build [--processed DIR] [--out DIR]
The same function runs on synthetic copies (validation/) by pointing it at another processed dir.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd

import config
from detectors import behavior as det_behavior
from detectors import bids as det_bids
from detectors import graph as det_graph
from features import behavior as feat_behavior
from features import bid_screens, category_norms, coalition_screens
from features.common import load_bids, load_deals
from ml import train_bids, train_coalitions
from scoring import overpay, risk


def run(proc: Path | None = None, out: Path | None = None, verbose: bool = True) -> dict:
    proc = proc or config.PROC
    out = out or config.OUT
    saved = config.PROC
    config.PROC = proc
    try:
        deals = load_deals()
        bids = load_bids()
    finally:
        config.PROC = saved
    log = print if verbose else (lambda *a, **k: None)
    log(f"deals {len(deals)}, bids {len(bids)} in {bids['lot_id'].nunique()} lots")

    # ---- features
    screens = bid_screens.build(bids)
    screens["p_collusion"] = train_bids.predict(screens)
    coalitions = coalition_screens.build(bids)
    coalitions["p_coalition"] = train_coalitions.predict(coalitions)
    norms = category_norms.build(deals, screens)
    pairs = feat_behavior.pair_features(deals)
    deals = deals.merge(pairs.drop(columns=["pair_first", "pair_last"]),
                        on=["customer_key", "category_group", "winner_key"], how="left")

    start = deals["deal_date"].max() - pd.Timedelta(days=config.WINDOW_DAYS)
    W = deals[(deals["deal_date"] >= start) & ~deals["winner_is_individual"]].copy()
    W["anomaly_pct"] = feat_behavior.anomaly_scores(W)
    W = W.merge(screens[["lot_id", "min_gap_min", "min_rel_diff"]], on="lot_id", how="left")
    log(f"window from {start.date()}: {len(W)} lots (individual winners excluded)")

    # ---- detectors
    sc = screens.merge(W[["lot_id", "category_group", "norm_key"]], on="lot_id", how="inner")
    sigs = det_bids.detect(sc, norms) + det_behavior.detect(W, norms)
    groups, members, edges, lot_group, G = det_graph.find_groups(bids, deals)
    locks = det_graph.customer_lock(deals, members)
    sigs += det_graph.detect(W, bids, groups, members, lot_group, locks)
    sigs += det_bids.detect_coalitions(coalitions, set(W["lot_id"]))
    S = pd.DataFrame(sigs)
    # per-lot and coalition models share the code bid_model_high: keep the stronger one per lot
    S = S.sort_values("points", kind="stable").drop_duplicates(["lot_id", "code"], keep="last").reset_index(drop=True)
    S = risk.adjust_base_rates(S, W, set(screens["lot_id"]))
    log(f"signals {len(S)}; groups {len(groups)}")

    # ---- risk + overpay
    R = risk.score(S)
    O = overpay.compute(W, norms)
    member_group = members.set_index("company_key")["group_id"].to_dict() if len(members) else {}
    W["group_id"] = [lot_group.get(l) or member_group.get(w) for l, w in zip(W["lot_id"], W["winner_key"])]
    L = W.merge(R, on="lot_id", how="left").merge(O, on="lot_id", how="left")
    L["risk"] = L["risk"].fillna(0).astype(int)
    L["level"] = L["level"].fillna("low")
    L["layers"] = L["layers"].apply(lambda x: list(x) if isinstance(x, (list, np.ndarray)) else [])
    L["top_signals"] = L["top_signals"].apply(lambda x: list(x) if isinstance(x, (list, np.ndarray)) else [])
    L["has_bids"] = L["lot_id"].isin(set(screens["lot_id"]))

    # group overpay = sum over its lots (UZS)
    if len(groups):
        g_over = L.groupby("group_id")["overpay_uzs"].sum()
        groups["overpay_uzs"] = groups["group_id"].map(g_over).fillna(0)

    # ---- save
    out.mkdir(parents=True, exist_ok=True)
    keep = ["lot_id", "deal_id", "deal_date", "customer_key", "customer_name", "winner_key", "winner_name",
            "start_price", "contract_price", "currency", "n_bidders", "ratio", "category_group", "category_ru", "norm_key",
            "category", "region", "method", "financing", "raw_category", "pair_lots", "pair_avg_ratio",
            "pair_total_uzs", "customer_lots", "pair_share", "anomaly_pct", "risk", "level", "layers",
            "top_signals", "n_layers", "overpay_uzs", "overpay_lo", "overpay_hi", "r_comp",
            "overpay_explanation", "group_id", "has_bids"]
    L[[c for c in keep if c in L]].to_parquet(out / "lots.parquet", index=False)
    S2 = S.copy()
    S2["evidence"] = S2["evidence"].apply(lambda e: json.dumps(e, ensure_ascii=False))
    S2["refs"] = S2["refs"].apply(lambda e: json.dumps(e, ensure_ascii=False))
    S2.to_parquet(out / "signals.parquet", index=False)
    screens.to_parquet(out / "screens.parquet", index=False)
    c2 = coalitions.copy()
    for c in ["members", "lots"]:
        c2[c] = c2[c].apply(lambda e: json.dumps(list(e), ensure_ascii=False))
    c2.to_parquet(out / "coalitions.parquet", index=False)
    norms.to_parquet(out / "norms.parquet", index=False)
    g2 = groups.copy()
    for c in ["perennial_losers", "top_customers", "lots", "win_seq"]:
        if c in g2:
            g2[c] = g2[c].apply(lambda e: json.dumps(e, ensure_ascii=False))
    g2.to_parquet(out / "groups.parquet", index=False)
    members.to_parquet(out / "group_members.parquet", index=False)
    edges.to_parquet(out / "group_edges.parquet", index=False)
    pd.DataFrame([(a, c, w["weight"]) for a, c, w in G.edges(data=True)],
                 columns=["source", "target", "shared_tenders"]).to_parquet(out / "graph_edges.parquet", index=False)

    lv = L["level"].value_counts().to_dict()
    summary = {"window_from": str(start.date()), "window_to": str(deals["deal_date"].max().date()),
               "lots_scored": int(len(L)), "signals": int(len(S)), "groups": int(len(groups)),
               "coalitions": int(len(coalitions)),
               "coalitions_flagged": int((coalitions["p_coalition"] >= config.BID_MODEL_P).sum()),
               "levels": {k: int(lv.get(k, 0)) for k in ["high", "medium", "low"]},
               "signals_by_code": S["code"].value_counts().to_dict() if len(S) else {}}
    (out / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2))
    log(json.dumps(summary, ensure_ascii=False, indent=2))
    return {"lots": L, "signals": S, "norms": norms, "groups": groups, "screens": screens}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--processed", type=Path, default=None)
    ap.add_argument("--out", type=Path, default=None)
    a = ap.parse_args()
    run(a.processed, a.out)
