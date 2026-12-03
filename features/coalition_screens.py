"""Coalition screens: the Mendeley labeled data (Imhof & Wallimann) computed the same way on our protocols.

A coalition = 3 firms. For every tender where all 3 placed a priced bid, screens are computed on those 3 bids
only (prices without VAT), then summarized over the coalition's tenders by min / max / mean / median.
Definitions were checked against the labeled file (a coalition whose tenders are identical reproduces every
value): cvbid and Diffperc in percent, Spread as a fraction, skew = sample skewness,
RD1 = (b2-b1) / sd(losers), RDnorm = (b2-b1) / mean adjacent gap, RDalter = (b2-b1) / (b3-b2).
D (absolute gap) and Kolmo_stat depend on the currency scale, so they are not used.
"""
from __future__ import annotations

import itertools
from collections import defaultdict

import numpy as np
import pandas as pd
from scipy import stats

SCREENS = ["cvbid", "skew1", "RD1", "RDnorm", "RDalter", "Diffperc", "Spread"]
AGGS = ["min", "max", "mean", "median"]
FEATURES = [f"{a}3{s}" for s in SCREENS for a in AGGS]
MIN_TENDERS = 3                     # the labeled coalitions all have 3+ shared tenders


def tender_screens(prices) -> dict:
    p = np.sort(np.asarray(prices, dtype=float))
    b1, b2, b3 = p
    d = b2 - b1
    sd_l = np.std(p[1:], ddof=1)
    gaps = np.diff(p).mean()
    return {
        "cvbid": 100 * p.std(ddof=1) / p.mean(),
        "skew1": float(stats.skew(p, bias=False)) if p.std() > 0 else np.nan,
        "RD1": d / sd_l if sd_l > 0 else np.nan,
        "RDnorm": d / gaps if gaps > 0 else np.nan,
        "RDalter": d / (b3 - b2) if b3 > b2 else np.nan,
        "Diffperc": 100 * d / b1,
        "Spread": (b3 - b1) / b1,
    }


def priced_bids(bids: pd.DataFrame) -> pd.DataFrame:
    b = bids[~bids["disqualified"] & ~bids["is_individual"]].copy()
    p = b["price_without_vat"].astype(float)
    b["p"] = p.where(p > 0, b["price_with_vat"].astype(float))
    b = b[b["p"] > 0]
    med = b.groupby("lot_id")["p"].transform("median")
    b = b[b["p"] >= 0.2 * med]                       # same parse-artefact filter as the per-lot screens
    return b.sort_values("p").drop_duplicates(["lot_id", "company_key"])


def build(bids: pd.DataFrame, min_tenders: int = MIN_TENDERS) -> pd.DataFrame:
    """One row per 3-firm coalition with min_tenders+ shared priced lots: FEATURES + members + lots."""
    b = priced_bids(bids)
    price = {(r.lot_id, r.company_key): r.p for r in b.itertuples(index=False)}
    lots_of = defaultdict(list)
    for lot, keys in b.groupby("lot_id")["company_key"]:
        keys = sorted(keys)
        if 3 <= len(keys) <= 15:                     # bigger lots would explode combinatorially
            for t in itertools.combinations(keys, 3):
                lots_of[t].append(lot)
    rows = []
    for trio, lots in lots_of.items():
        if len(lots) < min_tenders:
            continue
        T = pd.DataFrame([tender_screens([price[(lot, k)] for k in trio]) for lot in lots])
        T = T.replace([np.inf, -np.inf], np.nan)
        row = {"members": list(trio), "lots": list(lots), "n_tenders": len(lots)}
        for s in SCREENS:
            for a in AGGS:
                row[f"{a}3{s}"] = getattr(T[s], a)()
        rows.append(row)
    return pd.DataFrame(rows, columns=["members", "lots", "n_tenders"] + FEATURES)
