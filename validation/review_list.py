"""Top-20 real alerts (one per customer-supplier pair) for the team's manual review (validation/manual_review.csv).

Fara & Suraye fill two columns per tender: legit_explanation (1 = an obvious legal explanation exists, e.g. a
single supplier or a very narrow service; 0 = none found) and note. Rows left blank are not counted as reviewed.
No company names in the file: open the tender card (link) to see the details.

Usage: python -m validation.review_list [--n 20] [--web http://localhost:3000]
Existing answers are kept for tenders that stay in the list.
"""
from __future__ import annotations

import argparse

import pandas as pd

import config

OUT = config.REPO / "validation" / "manual_review.csv"
COLS = ["tender_id", "card", "risk", "layers", "category", "category_detail", "winner_to_start", "n_bidders",
        "top_reasons", "legit_explanation", "note"]


def build(n: int = 20, web: str = "http://localhost:3000") -> pd.DataFrame:
    L = pd.read_parquet(config.OUT / "lots.parquet")
    S = pd.read_parquet(config.OUT / "signals.parquet")
    # one lot per customer-supplier pair: 20 distinct cases, not 12 sibling lots of the same case
    top = (L[L["level"] == "high"].sort_values(["risk", "overpay_uzs"], ascending=False)
           .drop_duplicates(["customer_key", "winner_key"]).head(n))
    rows = []
    for r in top.itertuples(index=False):
        s = S[S["lot_id"].astype(str) == str(r.lot_id)].sort_values("points", ascending=False).head(3)
        rows.append({"tender_id": str(r.lot_id), "card": f"{web}/tenders/{r.lot_id}", "risk": int(r.risk),
                     "layers": ", ".join(r.layers), "category": r.category_ru, "category_detail": r.category,
                     "winner_to_start": round(float(r.ratio), 4) if pd.notna(r.ratio) else None,
                     "n_bidders": r.n_bidders,
                     "top_reasons": " | ".join(f"{c} (+{p})" for c, p in zip(s["code"], s["points"])),
                     "legit_explanation": None, "note": None})
    out = pd.DataFrame(rows, columns=COLS)
    if OUT.exists():                                   # keep answers already given
        old = pd.read_csv(OUT, dtype={"tender_id": str}).set_index("tender_id")
        for c in ["legit_explanation", "note"]:
            out[c] = out["tender_id"].map(old[c]) if c in old else None
    out.to_csv(OUT, index=False)
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=20)
    ap.add_argument("--web", default="http://localhost:3000")
    a = ap.parse_args()
    print(build(a.n, a.web)[["tender_id", "risk", "category", "top_reasons"]].to_string(index=False))
