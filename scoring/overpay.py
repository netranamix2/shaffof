"""Overpayment vs competitive lots of the category: contract - start * r_comp (UZS only, never below 0)."""
from __future__ import annotations

import numpy as np
import pandas as pd

from detectors.common import pct


def compute(d: pd.DataFrame, norms: pd.DataFrame) -> pd.DataFrame:
    n = norms.set_index("category_group")
    rc = d["category_group"].map(n["r_comp"])
    q25 = d["category_group"].map(n["r_comp_q25"])
    q75 = d["category_group"].map(n["r_comp_q75"])
    uzs = d["currency"].eq("UZS") & d["start_price"].gt(0)
    est = (d["contract_price"] - d["start_price"] * rc).clip(lower=0)
    lo = (d["contract_price"] - d["start_price"] * q75).clip(lower=0)
    hi = (d["contract_price"] - d["start_price"] * q25).clip(lower=0)
    out = pd.DataFrame({
        "lot_id": d["lot_id"],
        "overpay_uzs": np.where(uzs, est, np.nan),
        "overpay_lo": np.where(uzs, lo, np.nan),
        "overpay_hi": np.where(uzs, hi, np.nan),
        "r_comp": rc,
    })
    out["overpay_explanation"] = [
        (f"В конкурентных лотах категории (от 4 участников) цена падает в среднем до {pct(r, 0)} стартовой; "
         f"здесь — {pct(x)}.") if pd.notna(r) and pd.notna(x) else None
        for r, x in zip(rc, d["ratio"])]
    return out
