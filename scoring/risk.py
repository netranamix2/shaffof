"""Risk 0-100 from signal points; 'high' only when 2+ layers fire."""
from __future__ import annotations

import pandas as pd

import config

LAYER_ORDER = ["bids", "behavior", "graph", "documents"]
# one layer cannot carry a lot to 'high' on its own: correlated signals of a layer are capped
LAYER_CAP = 45


def level_of(risk: int, n_layers: int) -> str:
    if risk >= config.LEVEL_HIGH and n_layers >= config.MIN_LAYERS_HIGH:
        return "high"
    if risk >= config.LEVEL_MEDIUM:
        return "medium"
    return "low"


def score(signals: pd.DataFrame) -> pd.DataFrame:
    """signals: lot_id, layer, code, points -> per lot: risk, level, layers, top_signals."""
    if signals.empty:
        return pd.DataFrame(columns=["lot_id", "risk", "level", "layers", "top_signals"])
    per_layer = signals.groupby(["lot_id", "layer"])["points"].sum().clip(upper=LAYER_CAP).reset_index()
    risk = per_layer.groupby("lot_id")["points"].sum().clip(upper=100).astype(int)
    layers = per_layer.groupby("lot_id")["layer"].apply(lambda s: [x for x in LAYER_ORDER if x in set(s)])
    top = (signals.sort_values("points", ascending=False).groupby("lot_id")["code"]
           .apply(lambda s: list(dict.fromkeys(s))[:3]))
    out = pd.DataFrame({"risk": risk, "layers": layers, "top_signals": top}).reset_index()
    out["n_layers"] = out["layers"].str.len()
    # one-layer lots stay below the high threshold: the rule is part of the score, not just the label
    one = (out["n_layers"] < config.MIN_LAYERS_HIGH) & (out["risk"] >= config.LEVEL_HIGH)
    out.loc[one, "risk"] = config.LEVEL_HIGH - 1
    out["level"] = [level_of(r, n) for r, n in zip(out["risk"], out["n_layers"])]
    return out
