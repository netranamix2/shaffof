"""Build data/processed/deals.parquet from the downloaded DealsList pages (no network).

Columns: docs/00_API_contract.md section 5, plus `currency` (see below)
  deal_id, lot_id, portal, deal_date, customer_inn, customer_name, winner_inn, winner_name,
  winner_is_individual, start_price, contract_price, n_bidders, region, raw_category, currency

- dedupe by deal_id (the paged list overlaps at page boundaries); a later page file wins
- region: not in DealsList (it is in GetTrade), so null here; filled from lots.parquet later
- raw_category: DealsList `category_name`, which is really the lot description, not a category
- currency: ~2% of deals are in USD/EUR/RUB/CNY. Prices are kept in the deal's own currency, so
  never sum prices across currencies. (Extra column, not yet in the contract.)
- empty strings -> null

Usage (from repo root): python -X utf8 -m ingest.build_deals [pages_dir=data/raw/etender/deals] [out=data/processed/deals.parquet]
"""
import glob
import json
import sys
from pathlib import Path

import pandas as pd

from ingest.individuals import is_individual

REPO = Path(__file__).resolve().parents[1]
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO / "data" / "raw" / "etender" / "deals"
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else REPO / "data" / "processed" / "deals.parquet"
COLS = ["deal_id", "lot_id", "portal", "deal_date", "customer_inn", "customer_name", "winner_inn", "winner_name",
        "winner_is_individual", "start_price", "contract_price", "n_bidders", "region", "raw_category", "currency"]
CURRENCY = {"Сум": "UZS", "Доллар": "USD", "Евро": "EUR", "Рубль": "RUB", "Юань": "CNY"}


def nz(x):
    x = (x or "").strip() if isinstance(x, str) else x
    return x if x not in ("", None) else None


def normalize(raw_rows) -> pd.DataFrame:
    """DealsList rows -> deals.parquet schema (dedupe by deal_id, the last row wins). Used by the daily pipeline."""
    deals = {}
    for r in raw_rows:
        deals[r["deal_id"]] = r
    rows = [{
        "deal_id": r["deal_id"],
        "lot_id": r["trade_id"],
        "portal": "etender",
        "deal_date": r["deal_date"],
        "customer_inn": nz(r["customer_inn"]),
        "customer_name": nz(r["customer_name"]),
        "winner_inn": nz(r["provider_inn"]),
        "winner_name": nz(r["provider_name"]),
        "winner_is_individual": is_individual(r["provider_name"], r["provider_inn"]),
        "start_price": r["start_cost"],
        "contract_price": r["deal_cost"],
        "n_bidders": r["participants_count"],
        "region": None,
        "raw_category": nz(r["category_name"]),
        "currency": CURRENCY.get(r["currency_name"], r["currency_name"]),
    } for r in deals.values()]
    df = pd.DataFrame(rows, columns=COLS)
    df["deal_date"] = pd.to_datetime(df["deal_date"])
    df["n_bidders"] = df["n_bidders"].astype("Int64")
    df["region"] = df["region"].astype("string")
    return df.sort_values("deal_date", ascending=False).reset_index(drop=True)


def main():
    files = sorted(glob.glob(str(SRC / "page_*.json")))
    if not files:
        sys.exit(f"no page_*.json in {SRC}")
    raw = []
    for f in files:  # page_000001_final.json sorts after page_000001.json, so the re-fetch wins
        raw += json.loads(Path(f).read_text(encoding="utf-8"))
    df = normalize(raw)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_parquet(OUT, index=False)
    print(f"{len(files)} page files -> {len(df)} unique deals -> {OUT}")
    print(f"  {df.deal_date.min()} .. {df.deal_date.max()}; individual winners: {int(df.winner_is_individual.sum())}; "
          f"non-UZS: {int((df.currency != 'UZS').sum())}; null winner_inn: {int(df.winner_inn.isna().sum())}")


if __name__ == "__main__":
    main()
