"""validation/metrics.json — the only source of numbers for slides and the landing page.

  labeled            Mendeley holdout (models/bids_metrics.json, written by ml.train_bids)
  synthetic_in_real  pipeline on data/synth/<gen>/ (gen_b = final, independent; gen_a = our tuning set)
                     vs baselines: "contract >= 98% of start" and "single bidder"
  manual_review      validation/top20_for_review.csv (tender_id, legit_explanation 0/1, note) filled by the team
  real_data          counts and shares on the real deals

Usage: python -m validation.run_metrics [--gen gen_b]   (falls back to gen_a if gen_b is missing)
"""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timedelta, timezone

import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score, roc_curve

import config

SYNTH = config.DATA / "synth"


def recall_at_fpr(y, s, fpr_max=0.05) -> float:
    fpr, tpr, _ = roc_curve(y, s)
    ok = fpr <= fpr_max
    return float(tpr[ok].max()) if ok.any() else 0.0


def precision_at_k(y, s, k=100) -> float:
    idx = np.argsort(-np.asarray(s), kind="stable")[:k]
    return float(np.asarray(y)[idx].mean())


def evaluate(gen: str, verbose: bool = False) -> dict | None:
    from scoring.build import run
    d = SYNTH / gen
    if not (d / "deals.parquet").exists() or not (d / "labels.csv").exists():
        return None
    res = run(d, d / "scored", verbose=verbose)
    L = res["lots"]
    lab = pd.read_csv(d / "labels.csv", dtype={"lot_id": str})
    inj = set(lab.loc[lab["injected"] == 1, "lot_id"].astype(str))
    y = L["lot_id"].astype(str).isin(inj).astype(int).to_numpy()
    ours = L["risk"].to_numpy() + 1e-3 * L["anomaly_pct"].fillna(0).to_numpy()   # tie-break inside equal risk
    near = L["ratio"].fillna(0).to_numpy()
    single = -L["n_bidders"].fillna(99).to_numpy().astype(float)
    def block(s):
        return {"recall_at_fpr5": round(recall_at_fpr(y, s), 3), "pr_auc": round(float(average_precision_score(y, s)), 3),
                "precision_at_top100": round(precision_at_k(y, s), 3)}
    o = block(ours)
    by_pattern = {}
    if "pattern" in lab:
        for p, g in lab[lab["injected"] == 1].groupby("pattern"):
            sel = L["lot_id"].astype(str).isin(set(g["lot_id"].astype(str)))
            by_pattern[p] = {"lots": int(sel.sum()), "share_high": round(float((L.loc[sel, "level"] == "high").mean()), 3),
                             "share_medium_plus": round(float(L.loc[sel, "level"].isin(["high", "medium"]).mean()), 3)}
    flagged_high = L["level"] == "high"
    return {"generator": gen, "n_lots": int(len(L)), "n_injected": int(y.sum()),
            "ours": o,
            "ours_levels": {"precision_high": round(float(y[flagged_high].mean()), 3) if flagged_high.any() else 0.0,
                            "recall_high": round(float(flagged_high[y == 1].mean()), 3) if y.sum() else 0.0,
                            "recall_medium_plus": round(float(L["level"].isin(["high", "medium"])[y == 1].mean()), 3)},
            "baselines": {"near_start_rule": {**block(near), **rule(y, L["ratio"] >= config.NEAR_START_RATIO, "near")},
                          "single_bidder_rule": {**block(single), **rule(y, L["n_bidders"] == 1, "single")}},
            "by_pattern": by_pattern}


def rule(y, fired, name: str) -> dict:
    """A binary rule as investigators would use it: what it flags, how precise, how complete. A rule that fires on
    a third of all lots cannot keep the false-alarm rate under 5%, so its recall_at_fpr5 is 0 by construction."""
    f = np.asarray(fired.fillna(False), dtype=bool)
    y = np.asarray(y)
    real = _real_rule_share(name)
    return {"rule_precision": round(float(y[f].mean()), 3) if f.any() else 0.0,
            "rule_recall": round(float(f[y == 1].mean()), 3) if y.sum() else 0.0,
            "rule_fpr": round(float(f[y == 0].mean()), 3),
            "share_lots_flagged": round(float(f.mean()), 4),
            "share_real_lots_flagged": real}


def _real_rule_share(name: str) -> float | None:
    p = config.OUT / "lots.parquet"
    if not p.exists():
        return None
    L = pd.read_parquet(p, columns=["ratio", "n_bidders"])
    f = L["ratio"] >= config.NEAR_START_RATIO if name == "near" else L["n_bidders"] == 1
    return round(float(f.mean()), 4)


def labeled() -> dict:
    p = config.MODELS / "bids_metrics.json"
    if not p.exists():
        return {"source": ["swiss", "japan"], "test_size": 0, "precision": 0, "recall": 0, "roc_auc": 0}
    m = json.loads(p.read_text())["models"]
    m2, m3 = m["m2"], m["m3"]
    return {"source": ["swiss", "japan"], "test_size": m2["test_size"], **m2["test"],
            "per_source": {"swiss": m2["test_swiss"], "japan": m2["test_japan"]},
            "out_of_domain_italy": m2.get("out_of_domain_italy"),
            "model_3plus_bids": {"test_size": m3["test_size"], **m3["test"]},
            "coalition_model": _coalition(),
            "note": "Mendeley rows are 3-firm coalitions (median screens), not single tenders"}


def _coalition() -> dict | None:
    """3-firm coalition model on the full 28 Mendeley screens (ml/train_coalitions.py)."""
    p = config.MODELS / "coalition_metrics.json"
    if not p.exists():
        return None
    c = json.loads(p.read_text())
    out = {"test_size": c["test_size"], **c["test"],
           "per_source": {s: c[f"test_{s}"] for s in c["train_sources"]},
           "out_of_domain_italy": c.get("out_of_domain_italy")}
    s = config.OUT / "summary.json"
    if s.exists():
        sm = json.loads(s.read_text())
        out["applied_real"] = {"coalitions": sm.get("coalitions"), "flagged": sm.get("coalitions_flagged")}
    return out


def manual() -> dict:
    p = config.REPO / "validation" / "top20_for_review.csv"
    if not p.exists():
        return {"reviewed": 0, "legit_explanation_found": 0, "notes": "ручная проверка топ-20 ещё не заполнена"}
    m = pd.read_csv(p)
    m = m[pd.to_numeric(m["legit_explanation"], errors="coerce").notna()]    # blank rows = not reviewed yet
    if m.empty:
        return {"reviewed": 0, "legit_explanation_found": 0,
                "notes": "список топ-20 готов (validation/top20_for_review.csv), ответов ещё нет"}
    return {"reviewed": int(len(m)), "legit_explanation_found": int(m["legit_explanation"].astype(float).astype(int).sum()),
            "notes": "; ".join(str(x) for x in m.get("note", pd.Series(dtype=str)).dropna().head(5))}


def real() -> dict:
    d = pd.read_parquet(config.PROC / "deals.parquet")
    b = pd.read_parquet(config.PROC / "bids.parquet", columns=["lot_id"])
    end = d["deal_date"].max()
    w = d[d["deal_date"] >= end - pd.Timedelta(days=config.WINDOW_DAYS)]
    r = (w["contract_price"] / w["start_price"]).where(w["start_price"] > 0)
    parsed = int(b["lot_id"].nunique())
    pf = config.PROC / "parse_failures.csv"
    fails = len(pd.read_csv(pf)) if pf.exists() else None
    out = {"deals": int(len(d)), "deals_last_12m": int(len(w)), "protocols_parsed": parsed,
           "parse_fail_rate": round(fails / (parsed + fails), 4) if fails is not None else None,
           "share_near_start": round(float((r >= config.NEAR_START_RATIO).mean()), 4),
           "share_1_2_bidders": round(float((w["n_bidders"] <= 2).mean()), 4)}
    s = config.OUT / "summary.json"
    if s.exists():
        out["alerts"] = json.loads(s.read_text())["levels"]
    return out


def main(gen: str = "gen_b") -> dict:
    syn = evaluate(gen)
    used = gen
    if syn is None and gen != "gen_a":
        syn, used = evaluate("gen_a"), "gen_a"
    tuning = evaluate("gen_a") if used != "gen_a" else None
    m = {"generated_at": datetime.now(timezone(timedelta(hours=5))).isoformat(timespec="seconds"),
         "labeled": labeled(),
         "synthetic_in_real": syn or {"generator": gen, "n_lots": 0, "n_injected": 0,
                                       "ours": {"precision_at_top100": 0, "recall_at_fpr5": 0, "pr_auc": 0},
                                       "baselines": {}},
         "manual_review": manual(), "real_data": real()}
    if used == "gen_a":
        m["synthetic_in_real"]["note"] = "gen_b ещё не получен: это наш генератор (gen_a), на нём подбирались веса"
    if tuning:
        m["tuning_gen_a"] = tuning
    config.METRICS.write_text(json.dumps(m, ensure_ascii=False, indent=2))
    return m


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--gen", default="gen_b")
    print(json.dumps(main(ap.parse_args().gen), ensure_ascii=False, indent=2))
