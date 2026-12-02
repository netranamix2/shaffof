"""Layer B features on all deals: customer-supplier pair history and in-category anomaly score."""
from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest


def pair_features(deals: pd.DataFrame) -> pd.DataFrame:
    """Per lot: how often this customer-winner pair repeats in the category over the last 24 months."""
    end = deals["deal_date"].max()
    h = deals[(deals["deal_date"] >= end - pd.Timedelta(days=730)) & deals["winner_key"].notna()]
    keys = ["customer_key", "category_group"]
    cust = h.groupby(keys).size().rename("customer_lots")
    pair = h.groupby(keys + ["winner_key"]).agg(
        pair_lots=("lot_id", "size"),
        pair_avg_ratio=("ratio", "mean"),
        pair_first=("deal_date", "min"),
        pair_last=("deal_date", "max"),
    )
    uzs = h[h["currency"] == "UZS"].groupby(keys + ["winner_key"])["contract_price"].sum().rename("pair_total_uzs")
    pair = pair.join(uzs).join(cust, on=keys).reset_index()
    pair["pair_share"] = pair["pair_lots"] / pair["customer_lots"]
    pair["pair_total_uzs"] = pair["pair_total_uzs"].fillna(0)

    # category norm: typical top-supplier share among customers with 3+ lots in the category
    top = pair[pair["customer_lots"] >= 3].groupby(keys)["pair_share"].max().reset_index()
    norm = top.groupby("category_group")["pair_share"].median().rename("category_median_share").reset_index()
    pair = pair.merge(norm, on="category_group", how="left")
    cols = ["customer_key", "category_group", "winner_key", "pair_lots", "pair_avg_ratio", "pair_total_uzs",
            "customer_lots", "pair_share", "category_median_share", "pair_first", "pair_last"]
    return pair[cols]


def anomaly_scores(deals: pd.DataFrame, seed: int = 0) -> pd.Series:
    """IsolationForest per category group; returns the within-group percentile of abnormality (1 = most odd)."""
    X = pd.DataFrame({
        "log_start": np.log1p(deals["start_price"].clip(lower=0)),
        "ratio": deals["ratio"],
        "n_bidders": deals["n_bidders"],
        "pair_lots": deals["pair_lots"].fillna(0),
        "pair_share": deals["pair_share"].fillna(0),
    }, index=deals.index)
    X = X.fillna(X.median())
    out = pd.Series(np.nan, index=deals.index)
    for g, idx in deals.groupby("category_group").groups.items():
        if len(idx) < 50:
            continue
        m = IsolationForest(n_estimators=150, random_state=seed, n_jobs=-1).fit(X.loc[idx])
        s = -m.score_samples(X.loc[idx])          # higher = more anomalous
        out.loc[idx] = pd.Series(s, index=idx).rank(pct=True)
    return out
