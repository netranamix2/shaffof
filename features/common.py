"""Shared loaders: deals joined with their category, bids for bid statistics."""
from __future__ import annotations

import pandas as pd

import config


def load_deals() -> pd.DataFrame:
    """All deals, one row per lot (latest deal), with category_group/category/region attached.

    Category: lots.parquet (GetTrade) wins over the keyword group in category_groups.parquet.
    """
    d = pd.read_parquet(config.PROC / "deals.parquet")
    d["lot_id"] = d["lot_id"].astype(str)
    d["deal_date"] = pd.to_datetime(d["deal_date"], errors="coerce")
    d = d.sort_values("deal_date").drop_duplicates("lot_id", keep="last")

    cg_path = config.PROC / "category_groups.parquet"
    if not cg_path.exists():                     # synthetic dirs may ship deals/bids only
        cg_path = config.REPO / "data" / "processed" / "category_groups.parquet"
    cg = pd.read_parquet(cg_path)
    cg["lot_id"] = cg["lot_id"].astype(str)
    d = d.merge(cg.drop_duplicates("lot_id"), on="lot_id", how="left")
    miss = d["category_group"].isna()
    if miss.any():                               # lots unknown to the keyword file: same rule on the description
        from ingest.categories import group_of
        d.loc[miss, "category_group"] = d.loc[miss, "raw_category"].map(group_of)

    lots_path = config.PROC / "lots.parquet"
    if not lots_path.exists():                   # synthetic dirs: copied lots keep the real lot details
        lots_path = config.REPO / "data" / "processed" / "lots.parquet"
    if lots_path.exists():
        lots = pd.read_parquet(lots_path)
        lots["lot_id"] = lots["lot_id"].astype(str)
        keep = [c for c in ["lot_id", "category", "category_group", "region", "method", "financing"] if c in lots]
        lots = lots[keep].drop_duplicates("lot_id").rename(
            columns={c: f"{c}_lot" for c in keep if c != "lot_id"})
        d = d.merge(lots, on="lot_id", how="left")
        if "category_group_lot" in d:
            d["category_group"] = d["category_group_lot"].fillna(d["category_group"])
        if "region_lot" in d:
            d["region"] = d["region_lot"].fillna(d.get("region"))
        for c in ["category", "method", "financing"]:
            if f"{c}_lot" in d:
                d[c] = d[f"{c}_lot"]
        d = d.drop(columns=[c for c in d.columns if c.endswith("_lot")])
    for c in ["category", "method", "financing", "region"]:
        if c not in d:
            d[c] = None

    d["category_group"] = d["category_group"].fillna("other")
    d["category_ru"] = d["category_group"].map(config.CATEGORY_RU).fillna("Прочее")
    _fill_category_from_description(d)
    d["norm_key"] = norm_keys(d)
    d["ratio"] = d["contract_price"] / d["start_price"]
    d.loc[(d["start_price"] <= 0) | ~d["ratio"].between(0.01, 1.5), "ratio"] = float("nan")
    d["winner_is_individual"] = d["winner_is_individual"].fillna(0).astype(bool)
    d["customer_key"] = "inn:" + d["customer_inn"].astype(str)
    d["winner_key"] = d["winner_inn"].apply(lambda x: f"inn:{x}" if pd.notna(x) and str(x).strip() else None)
    d["currency"] = d["currency"].fillna("UZS") if "currency" in d else "UZS"
    return d.reset_index(drop=True)


def _fill_category_from_description(d: pd.DataFrame) -> None:
    """Lots without GetTrade details (older lots, copies in synthetic sets) take the most common real category
    of lots with the same description in the same category group."""
    miss = d["category"].isna() & d["raw_category"].notna()
    if not miss.any() or d["category"].notna().sum() == 0:
        return
    known = d[d["category"].notna() & d["raw_category"].notna()]
    m = (known.groupby(["category_group", "raw_category"])["category"]
         .agg(lambda s: s.value_counts().index[0]))
    idx = pd.MultiIndex.from_frame(d.loc[miss, ["category_group", "raw_category"]])
    d.loc[miss, "category"] = m.reindex(idx).to_numpy()


def norm_keys(d: pd.DataFrame) -> pd.Series:
    """Which norm a lot is compared with: its real category when that category has MIN_NORM_LOTS lots in the
    last 12 months, else its category group. Narrow markets (e.g. valuation of state property) get their own norm
    instead of being judged against a broad group."""
    end = d["deal_date"].max()
    w = d[d["deal_date"] >= end - pd.Timedelta(days=config.WINDOW_DAYS)]
    counts = w["category"].value_counts()
    big = set(counts[counts >= config.MIN_NORM_LOTS].index)
    cat = d["category"].where(d["category"].isin(big))
    return ("cat:" + cat).fillna(d["category_group"])


def window_start(d: pd.DataFrame, days: int = config.WINDOW_DAYS) -> pd.Timestamp:
    return d["deal_date"].max() - pd.Timedelta(days=days)


def load_bids() -> pd.DataFrame:
    b = pd.read_parquet(config.PROC / "bids.parquet")
    b = b[b["company_key"].notna()].copy()  # one unparseable row has no name at all
    b["lot_id"] = b["lot_id"].astype(str)
    for c in ["is_winner", "is_reserve", "disqualified", "is_individual"]:
        if c in b:
            b[c] = b[c].fillna(0).astype(bool)
        else:
            b[c] = False
    b["submitted_at"] = pd.to_datetime(b["submitted_at"], errors="coerce")
    return b
