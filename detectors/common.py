"""Signal object and Russian number formatting shared by all detectors."""
from __future__ import annotations

import math

import config


def pct(x: float, digits: int = 1) -> str:
    """0.004 -> '0,4%'"""
    s = f"{x * 100:.{digits}f}".rstrip("0").rstrip(".") if digits else f"{x * 100:.0f}"
    return s.replace(".", ",") + "%"


def num(x: float, digits: int = 1) -> str:
    s = f"{x:.{digits}f}".rstrip("0").rstrip(".") if digits else f"{x:.0f}"
    return s.replace(".", ",")


def money(x: float) -> str:
    """412000000 -> '412 млн сум'"""
    if x >= 1e9:
        return f"{num(x / 1e9, 2)} млрд сум"
    if x >= 1e6:
        return f"{num(x / 1e6, 1)} млн сум"
    return f"{int(round(x)):,}".replace(",", " ") + " сум"


def clean(v):
    if isinstance(v, float):
        if math.isnan(v) or math.isinf(v):
            return None
        return round(v, 4)
    if hasattr(v, "item"):          # numpy scalar
        return clean(v.item())
    return v


def signal(lot_id, layer: str, code: str, scale: float, reason: str, evidence: dict, refs: list | None = None) -> dict:
    """scale in [0, 1] multiplies the max points for the code from config.POINTS."""
    scale = max(0.0, min(1.0, float(scale)))
    pts = int(round(config.POINTS[code] * scale))
    if refs is None:
        refs = [{"type": "lot", "id": str(lot_id), "label": f"Лот {lot_id}"}]
    return {"lot_id": str(lot_id), "layer": layer, "code": code, "points": max(pts, 1), "reason": reason,
            "evidence": {k: clean(v) for k, v in evidence.items()}, "refs": refs}


def protocol_ref(lot_id) -> dict:
    return {"type": "protocol", "id": str(lot_id), "label": f"Протокол лота {lot_id}"}
