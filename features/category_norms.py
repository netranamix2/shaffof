"""Category norms: what is normal for each category group (last 12 months; small groups -> 24 months -> global)."""
from __future__ import annotations

import numpy as np
import pandas as pd

import config


def _deal_stats(d: pd.DataFrame) -> dict:
    r = d["ratio"].dropna()
    comp = d.loc[d["n_bidders"] >= config.COMP_MIN_BIDDERS, "ratio"].dropna()
    nb = d["n_bidders"].dropna()
    return {
        "n_lots": int(len(d)),
        "median_winner_to_start": float(r.median()) if len(r) else np.nan,
        "q25_winner_to_start": float(r.quantile(0.25)) if len(r) else np.nan,
        "q75_winner_to_start": float(r.quantile(0.75)) if len(r) else np.nan,
        "share_near_start": float((r >= config.NEAR_START_RATIO).mean()) if len(r) else np.nan,
        "median_bidders": float(nb.median()) if len(nb) else np.nan,
        "share_1_2_bidders": float((nb <= 2).mean()) if len(nb) else np.nan,
        "n_comp": int(len(comp)),
        "r_comp": float(comp.median()) if len(comp) >= 10 else np.nan,
        "r_comp_q25": float(comp.quantile(0.25)) if len(comp) >= 10 else np.nan,
        "r_comp_q75": float(comp.quantile(0.75)) if len(comp) >= 10 else np.nan,
    }


def _bid_stats(s: pd.DataFrame) -> dict:
    out = {"n_bid_lots": int(len(s))}
    for col in ["cv", "diffp", "skew", "min_gap_min"]:
        v = s[col].dropna() if col in s else pd.Series(dtype=float)
        out[f"median_{col}"] = float(v.median()) if len(v) else np.nan
        out[f"q10_{col}"] = float(v.quantile(0.10)) if len(v) else np.nan
        out[f"std_{col}"] = float(v.std()) if len(v) > 1 else np.nan
    return out


def build(deals: pd.DataFrame, screens: pd.DataFrame) -> pd.DataFrame:
    """One row per norm_key: category groups (key = group code) and real categories with enough lots
    (key = 'cat:<category>'). Category rows fall back to their group for bid norms when protocols are few."""
    end = deals["deal_date"].max()
    w12 = deals[deals["deal_date"] >= end - pd.Timedelta(days=365)]
    w24 = deals[deals["deal_date"] >= end - pd.Timedelta(days=730)]
    s = screens.merge(deals[["lot_id", "category_group", "norm_key"]], on="lot_id", how="left")

    glob = {**_deal_stats(w12), **_bid_stats(s)}
    rows, by_group = [], {}
    for g in sorted(deals["category_group"].unique()):
        a = w12[w12["category_group"] == g]
        src = "12m"
        if len(a) < config.MIN_NORM_LOTS:
            a, src = w24[w24["category_group"] == g], "24m"
        ds = _deal_stats(a) if len(a) >= config.MIN_NORM_LOTS else {**glob, "n_lots": int(len(a))}
        if len(a) < config.MIN_NORM_LOTS:
            src = "global"
        sg = s[s["category_group"] == g]
        bs = _bid_stats(sg) if len(sg) >= config.MIN_NORM_LOTS else {k: glob[k] for k in _bid_stats(s)}
        row = {"norm_key": g, "category_group": g, "category": config.CATEGORY_RU.get(g, g), "norm_source": src,
               "bid_norm_source": "category" if len(sg) >= config.MIN_NORM_LOTS else "global", **ds, **bs}
        # overpay needs a competitive benchmark; fall back to the global one
        for k in ["r_comp", "r_comp_q25", "r_comp_q75"]:
            if pd.isna(row[k]):
                row[k] = glob[k]
        rows.append(row)
        by_group[g] = row

    for key in sorted(k for k in deals["norm_key"].dropna().unique() if str(k).startswith("cat:")):
        a = w12[w12["norm_key"] == key]
        grp = by_group[a["category_group"].mode().iloc[0]] if len(a) else None
        if grp is None:
            continue
        ds = _deal_stats(a)
        sk = s[s["norm_key"] == key]
        has_bids = len(sk) >= config.MIN_NORM_LOTS
        bs = _bid_stats(sk) if has_bids else {k: grp[k] for k in _bid_stats(s)}
        row = {"norm_key": key, "category_group": grp["category_group"], "category": key[4:],
               "norm_source": "category_12m", "bid_norm_source": "category" if has_bids else "group", **ds, **bs}
        for k in ["r_comp", "r_comp_q25", "r_comp_q75"]:
            if pd.isna(row[k]):
                row[k] = grp[k]
        rows.append(row)
    norms = pd.DataFrame(rows)
    norms.attrs["global"] = glob
    return norms
