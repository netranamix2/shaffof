"""Explainability for /validation: what the models and the risk score actually rely on.

  bid_model        permutation importance on the Mendeley holdout (Swiss + Japan, same split as ml.train_bids):
                   how much ROC-AUC drops when one screen is shuffled. Model-agnostic, no extra dependencies.
  coalition_model  the same for the 3-firm coalition model, screens summed over min/max/mean/median.
  risk_scoring     average share of each signal in the risk points of real high-risk lots.

Written to models/explainability.json (make score runs it); the API adds it to /validation as "explainability".
Usage: python -m ml.explain
"""
from __future__ import annotations

import json
from collections import defaultdict

import pandas as pd
from sklearn.inspection import permutation_importance
from sklearn.model_selection import train_test_split

import config
from features.coalition_screens import SCREENS
from ml import train_bids, train_coalitions

OUT = config.MODELS / "explainability.json"

SCREEN_RU = {
    "cv": "Разброс ставок (коэффициент вариации)", "spd": "Размах ставок (макс − мин) / мин",
    "diffp": "Отрыв второго места от победителя", "rd": "Относительная дистанция (отрыв / разброс проигравших)",
    "skew": "Асимметрия ставок",
    "cvbid": "Разброс ставок тройки", "skew1": "Асимметрия ставок тройки", "RD1": "Отрыв / разброс проигравших",
    "RDnorm": "Отрыв / средний шаг между ставками", "RDalter": "Отрыв / шаг между проигравшими",
    "Diffperc": "Отрыв второго места, %", "Spread": "Размах ставок тройки",
}
SIGNAL_RU = {
    "bid_model_high": "Модель на раскрытых картелях", "low_bid_spread": "Малый разброс ставок",
    "small_winner_gap": "Малый отрыв победителя", "cover_bids": "Прикрывающие ставки", "bid_skew": "Асимметрия ставок",
    "equal_scores": "Одинаковые баллы", "near_start_price": "Цена у стартовой", "few_bidders": "Мало участников",
    "pair_concentration": "Устойчивая пара заказчик — поставщик", "fast_submissions": "Заявки с разницей в минуты",
    "equal_prices": "Одинаковые цены", "category_anomaly": "Аномалия в категории",
    "rotation_in_group": "Ротация побед в группе", "group_wins_inside": "Победы внутри группы",
    "perennial_loser": "Вечный проигравший", "customer_lock": "Группа держит заказчика",
}


def _rows(imp: dict, labels: dict, model: str) -> list[dict]:
    tot = sum(max(v, 0) for v in imp.values()) or 1.0
    return [{"model": model, "feature": k, "label_ru": labels.get(k, k), "importance": round(max(v, 0) / tot, 4)}
            for k, v in sorted(imp.items(), key=lambda kv: -kv[1])]


def bid_model(seed: int = 0) -> list[dict]:
    feats = train_bids.FEATS["m3"]
    L = train_bids.load_labeled()
    D = L[L["source"].isin(train_bids.TRAIN_SOURCES)].dropna(subset=feats)
    tr, te = train_test_split(D, test_size=0.25, stratify=D["source"] + D["collusion"].astype(str), random_state=seed)
    m = train_bids._model(seed).fit(tr[feats], tr["collusion"])
    r = permutation_importance(m, te[feats], te["collusion"], scoring="roc_auc", n_repeats=10, random_state=seed,
                               n_jobs=-1)
    return _rows(dict(zip(feats, r.importances_mean)), SCREEN_RU, "bid_model")


def coalition_model(seed: int = 0) -> list[dict]:
    C = pd.read_parquet(config.EXT / "labeled_coalitions.parquet")
    D = C[C["source"].isin(train_bids.TRAIN_SOURCES)].reset_index(drop=True)
    tr, te = train_test_split(D, test_size=0.25, stratify=D["source"] + D["collusion"].astype(str), random_state=seed)
    m = train_coalitions._model(seed).fit(train_coalitions._X(tr), tr["collusion"])
    X = train_coalitions._X(te)
    r = permutation_importance(m, X, te["collusion"], scoring="roc_auc", n_repeats=5, random_state=seed, n_jobs=-1)
    per_screen = defaultdict(float)
    for col, v in zip(X.columns, r.importances_mean):
        per_screen[next(s for s in SCREENS if col.endswith("3" + s))] += v
    return _rows(dict(per_screen), SCREEN_RU, "coalition_model")


def risk_scoring() -> list[dict]:
    L = pd.read_parquet(config.OUT / "lots.parquet")
    S = pd.read_parquet(config.OUT / "signals.parquet")
    high = set(L.loc[L["level"] == "high", "lot_id"].astype(str))
    s = S[S["lot_id"].astype(str).isin(high)].copy()
    if s.empty:
        return []
    s["share"] = s["points"] / s.groupby("lot_id")["points"].transform("sum")
    contrib = (s.groupby("code")["share"].sum() / len(high)).to_dict()
    return _rows(contrib, SIGNAL_RU, "risk_scoring")


def build() -> dict:
    rows = bid_model() + coalition_model() + risk_scoring()
    out = {"method": {"bid_model": "permutation importance, падение ROC-AUC на отложенной части Mendeley",
                      "coalition_model": "permutation importance по скринам (сумма min/max/mean/median)",
                      "risk_scoring": "средняя доля сигнала в баллах реальных лотов с высоким риском"},
           "items": rows}
    config.MODELS.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2))
    return out


if __name__ == "__main__":
    o = build()
    for r in o["items"]:
        print(f"{r['model']:16s} {r['importance']:.3f}  {r['label_ru']}")
