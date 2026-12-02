"""Data summary -> data/reports/summary.json (and printed).

All numbers are computed from data/processed/*.parquet; nothing is typed in by hand.
- share_near_start: contract_price / start_price >= 0.98 (a per-deal ratio, so mixed currencies are fine)
- share_1_2_bidders: n_bidders in {1, 2}
- repeated pairs: (customer_inn, winner_inn) with >= 3 deals; deals without a winner INN are left out
- top categories: from lots.parquet `category` when it exists (DealsList has no category)
Computed for all deals and for the last 12 months.

Usage (from repo root): python -X utf8 -m ingest.report [processed_dir=data/processed] [out=data/reports/summary.json]
"""
import datetime as dt
import json
import sys
from pathlib import Path

import pandas as pd

REPO = Path(__file__).resolve().parents[1]
PROC = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO / "data" / "processed"
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else REPO / "data" / "reports" / "summary.json"


def block(d, lots):
    ratio = d.contract_price / d.start_price
    ok = d.start_price > 0
    pairs = d.dropna(subset=["customer_inn", "winner_inn"]).groupby(["customer_inn", "winner_inn"]).size()
    rep = pairs[pairs >= 3]
    out = {
        "deals": int(len(d)),
        "date_from": d.deal_date.min().date().isoformat(),
        "date_to": d.deal_date.max().date().isoformat(),
        "share_near_start": round(float((ratio[ok] >= 0.98).mean()), 4),
        "median_contract_to_start": round(float(ratio[ok].median()), 4),
        "share_1_2_bidders": round(float(d.n_bidders.isin([1, 2]).mean()), 4),
        "share_single_bidder": round(float((d.n_bidders == 1).mean()), 4),
        "median_bidders": float(d.n_bidders.median()),
        "repeated_pairs_3plus": {"pairs": int(len(rep)), "deals": int(rep.sum()),
                                 "share_of_deals": round(float(rep.sum() / len(d)), 4)},
        "winner_is_individual": int(d.winner_is_individual.sum()),
        "non_uzs_deals": int((d.currency != "UZS").sum()) if "currency" in d else None,
        "deals_without_winner_inn": int(d.winner_inn.isna().sum()),
    }
    if lots is not None:
        m = d.merge(lots[["lot_id", "category"]], on="lot_id", how="inner")
        out["top_categories"] = [{"category": c, "deals": int(n)} for c, n in m.category.value_counts().head(10).items()]
        out["top_categories_coverage"] = f"{m.lot_id.nunique()} of {d.lot_id.nunique()} lots have details"
    else:
        out["top_categories"] = None
    return out


def main():
    d = pd.read_parquet(PROC / "deals.parquet")
    lots_f = PROC / "lots.parquet"
    lots = pd.read_parquet(lots_f) if lots_f.exists() else None
    cutoff = d.deal_date.max() - pd.Timedelta(days=365)
    summary = {
        "generated_at": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "source": "etender.uzex.uz api/common/DealsList",
        "all": block(d, lots),
        "last_12_months": block(d[d.deal_date > cutoff], lots),
        "notes": [] if lots is not None else ["top_categories: lots.parquet not built yet (category comes from GetTrade)"],
    }
    pp = PROC / "parse_failures.csv"
    bids_f = next((f for f in (PROC / "bids.parquet", PROC / "bids.csv") if f.exists()), None)
    if bids_f is not None:
        b = pd.read_parquet(bids_f) if bids_f.suffix == ".parquet" else pd.read_csv(bids_f, encoding="utf-8-sig")
        nl = b.lot_id.nunique()
        nf = len(pd.read_csv(pp, encoding="utf-8-sig")) if pp.exists() else None
        summary["protocols"] = {"lots_parsed": int(nl), "bids": int(len(b)),
                                "parse_failures": nf, "parse_fail_rate": round(nf / nl, 4) if nf is not None and nl else None}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    print(f"-> {OUT}")


if __name__ == "__main__":
    main()
