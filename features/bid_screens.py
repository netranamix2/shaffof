"""Layer A features: per-lot bid screens from protocol bids (prices WITHOUT VAT).

Screens follow the collusion-screening literature (Imhof, Huber & Imhof) and are computed the same way as
the Mendeley labeled data: cv, spd, diffp, rd, kurt, skew, n_bids. Plus submission-time and equal-price
features for the behavior layer (they come from the same protocols).
"""
from __future__ import annotations

import numpy as np
import pandas as pd
from scipy import stats


def _price(b: pd.DataFrame) -> pd.Series:
    p = b["price_without_vat"].astype(float)
    return p.where(p > 0, b["price_with_vat"].astype(float))


def lot_screens(prices: np.ndarray) -> dict:
    """Screens for one lot from its valid bid prices."""
    p = np.sort(prices.astype(float))
    n = len(p)
    out = {"n_bids": n, "cv": np.nan, "spd": np.nan, "diffp": np.nan, "rd": np.nan, "kurt": np.nan,
           "skew": np.nan, "min_rel_diff": np.nan}
    if n < 2:
        return out
    mean = p.mean()
    out["cv"] = p.std(ddof=1) / mean if mean > 0 else np.nan
    out["spd"] = (p[-1] - p[0]) / p[0] if p[0] > 0 else np.nan
    out["diffp"] = (p[1] - p[0]) / p[0] if p[0] > 0 else np.nan
    out["min_rel_diff"] = float(np.min(np.diff(p) / p[:-1])) if p[0] > 0 else np.nan
    if n >= 3:
        sd_losers = p[1:].std(ddof=1)
        out["rd"] = (p[1] - p[0]) / sd_losers if sd_losers > 0 else np.nan
        if p.std() > 0:
            out["skew"] = float(stats.skew(p, bias=False))
    if n >= 4 and p.std() > 0:
        out["kurt"] = float(stats.kurtosis(p, bias=False))
    return out


def min_submit_gap(times: pd.Series) -> float:
    """Smallest interval in minutes between submissions of different participants."""
    t = times.dropna().sort_values()
    if len(t) < 2:
        return np.nan
    return float(t.diff().dt.total_seconds().div(60).min())


def build(bids: pd.DataFrame) -> pd.DataFrame:
    b = bids[~bids["disqualified"]].copy()
    b["p"] = _price(b)
    b = b[b["p"] > 0]
    # drop parse artefacts: a "bid" below 20% of the lot median is a misread number, not a price
    med = b.groupby("lot_id")["p"].transform("median")
    b = b[b["p"] >= 0.2 * med]
    rows = []
    for lot_id, g in b.groupby("lot_id", sort=False):
        r = lot_screens(g["p"].to_numpy())
        r["lot_id"] = lot_id
        r["min_gap_min"] = min_submit_gap(g.drop_duplicates("company_key")["submitted_at"])
        w = g[g["is_winner"]]
        r["winner_price"] = float(w["p"].iloc[0]) if len(w) else float(g["p"].min())
        r["winner_is_lowest"] = bool(len(w) == 0 or w["p"].iloc[0] <= g["p"].min() + 1e-6)
        rows.append(r)
    return pd.DataFrame(rows)
