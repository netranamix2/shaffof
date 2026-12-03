"""Protocol texts -> data/processed/bids.parquet + parse_failures.csv, then companies.parquet (deals + bids).

Re-parses every protocol text (pypdf output, protocol_<lot>.txt or <lot>.txt) with ingest.parse_protocols,
so the result does not depend on an older bids.csv.
Columns (docs/00_API_contract.md section 5):
  lot_id, participant_name, participant_inn, company_key, is_individual, price_with_vat, price_without_vat,
  score, submitted_at, is_winner, is_reserve, disqualified
- INN is in the protocol only for the winner and the reserve; everyone else gets company_key from the name
  (inn:<INN> when the normalized name maps to exactly one known INN, else name:<normalized name>)
- disqualified: the bidder did not pass ("O'ta olmagan" / "Nomuvofiq"); no price, no score
- compare prices WITHOUT VAT (price_without_vat)
- lots whose parse reported a problem are kept and listed in parse_failures.csv (lot_id, reason)
- names are cleaned of glued protocol cells; rows of one lot with the same normalized name are merged;
  rows that end up with no company_key (no name, no INN) are dropped and counted

Usage (from repo root): python -X utf8 -m ingest.build_bids [text_dir=data/raw/etender/protocols/text]
"""
import sys
from pathlib import Path

import pandas as pd

from ingest import companies
from ingest.individuals import is_individual
from ingest.parse_protocols import clean_name, parse_text

REPO = Path(__file__).resolve().parents[1]
PROC = REPO / "data" / "processed"
COLS = ["lot_id", "participant_name", "participant_inn", "company_key", "is_individual", "price_with_vat",
        "price_without_vat", "score", "submitted_at", "is_winner", "is_reserve", "disqualified"]


def normalize(rows) -> tuple[pd.DataFrame, int]:
    """parse_text rows -> bid rows without company_key (names cleaned, same-name rows of a lot merged).
    Returns (bids, merged_row_count). Used by main() and by the daily pipeline."""
    b = pd.DataFrame(rows)
    b["participant_name"] = b.participant_name.map(clean_name)
    b["participant_inn"] = b.participant_inn.where(b.participant_inn.astype(str).str.strip() != "", None)
    # one row per (lot, bidder): rows whose names normalize the same are merged (first non-null per field)
    b["_nn"] = b.participant_name.map(companies.name_norm)
    n0 = len(b)
    has_nn = b._nn != ""
    agg = {c: "first" for c in b.columns if c not in ("lot_id", "_nn")}
    agg.update({"is_winner": "max", "is_reserve": "max", "disqualified": "min"})
    b = pd.concat([b[has_nn].groupby(["lot_id", "_nn"], as_index=False, sort=False).agg(agg), b[~has_nn]],
                  ignore_index=True)
    merged = n0 - len(b)
    b["is_individual"] = [is_individual(n, i) for n, i in zip(b.participant_name, b.participant_inn)]
    b["submitted_at"] = pd.to_datetime(b.submitted_at, format="%d.%m.%Y %H:%M", errors="coerce")
    for c in ("is_winner", "is_reserve", "disqualified"):
        b[c] = b[c].astype(bool)
    return b.drop(columns=["_nn"]), merged


def assign_keys(b: pd.DataFrame, deals: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame, int]:
    """company_key for every bid row from deals (winners) + all bids. Returns (bids, companies, dropped_rows).
    Pure: writes nothing (the caller decides where companies.parquet goes)."""
    deal_recs = [(n, i, "deal") for n, i in zip(deals.winner_name, deals.winner_inn) if n or i]
    bid_recs = [(n, i, "bid") for n, i in zip(b.participant_name, b.participant_inn)]
    comp, _, _, keys = companies.build(deal_recs + bid_recs)
    b = b.copy()
    b["company_key"] = keys[len(deal_recs):]
    dropped = int(b.company_key.isna().sum())  # no usable name and no INN: nothing to key the bidder on
    b = b[b.company_key.notna()]
    b = b[COLS].sort_values(["lot_id", "price_without_vat"], na_position="last").reset_index(drop=True)
    return b, comp, dropped


def main(text_dir):
    files = sorted(Path(text_dir).glob("*.txt"))
    if not files:
        sys.exit(f"no protocol texts in {text_dir}")
    rows, fails = [], []
    for f in files:
        lot_id = int(f.stem.replace("protocol_", ""))
        r, problem = parse_text(lot_id, f.read_text(encoding="utf-8"))
        rows += r
        if problem:
            fails.append({"lot_id": lot_id, "reason": problem})
    b, merged = normalize(rows)
    d = pd.read_parquet(PROC / "deals.parquet", columns=["winner_name", "winner_inn"])
    b, comp, dropped = assign_keys(b, d)
    comp.to_parquet(PROC / "companies.parquet", index=False)
    print(f"{len(comp)} companies -> {PROC / 'companies.parquet'}")
    b.to_parquet(PROC / "bids.parquet", index=False)
    pd.DataFrame(fails, columns=["lot_id", "reason"]).to_csv(PROC / "parse_failures.csv", index=False,
                                                             encoding="utf-8-sig")
    ok = b[~b.disqualified]
    print(f"{len(files)} protocols -> {len(b)} bid rows, {b.lot_id.nunique()} lots -> {PROC / 'bids.parquet'}")
    print(f"  parse problems: {len(fails)} lots ({len(fails) / len(files):.1%}) -> parse_failures.csv")
    print(f"  merged duplicate rows (same lot, same normalized name): {merged}; dropped rows without company_key: "
          f"{dropped}")
    print(f"  disqualified rows: {int(b.disqualified.sum())}; valid bids without price: "
          f"{int(ok.price_without_vat.isna().sum())}; individuals: {int(b.is_individual.sum())}")
    print(f"  with INN: {int(b.participant_inn.notna().sum())}; company_key inn: "
          f"{int(b.company_key.str.startswith('inn:').sum())}, name: {int(b.company_key.str.startswith('name:').sum())}")
    n = ok.groupby("lot_id").price_without_vat.count()
    print(f"  lots with 2+ priced bids (usable for bid screens): {int((n >= 2).sum())}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else REPO / "data" / "raw" / "etender" / "protocols" / "text")
