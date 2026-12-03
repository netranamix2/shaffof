"""Coalition classifier: Mendeley labeled coalitions (Swiss + Japan; Italy = out-of-domain test), applied to
3-firm groups that bid together in our protocols (features/coalition_screens.py computes the same screens).

This is the setting the labeled data was built for: each row is a coalition of 3 firms with screens summarized
over their shared tenders, so the model scores groups of companies, which feeds the bids layer of every lot
where such a group bid together.

Usage: python -m ml.train_coalitions   -> models/coalition.joblib, models/coalition_metrics.json
"""
from __future__ import annotations

import json

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split

import config
from features.coalition_screens import FEATURES
from ml.train_bids import TRAIN_SOURCES, _scores

MODEL = "coalition.joblib"


def _X(df: pd.DataFrame) -> pd.DataFrame:
    return df[FEATURES].astype(float).replace([np.inf, -np.inf], np.nan)


def _model(seed=0):
    return RandomForestClassifier(n_estimators=500, min_samples_leaf=3, class_weight="balanced",
                                  random_state=seed, n_jobs=-1)


def train(seed: int = 0) -> dict:
    L = pd.read_parquet(config.EXT / "labeled_coalitions.parquet")
    D = L[L["source"].isin(TRAIN_SOURCES)].reset_index(drop=True)
    tr, te = train_test_split(D, test_size=0.25, stratify=D["source"] + D["collusion"].astype(str),
                              random_state=seed)
    m = _model(seed).fit(_X(tr), tr["collusion"])
    rep = {"features": "min/max/mean/median of cvbid, skew, RD1, RDnorm, RDalter, Diffperc, Spread (3 firms)",
           "train_sources": TRAIN_SOURCES, "train_size": int(len(tr)), "test_size": int(len(te)),
           "test": _scores(te["collusion"], m.predict_proba(_X(te))[:, 1])}
    for src in TRAIN_SOURCES:
        t = te[te["source"] == src]
        rep[f"test_{src}"] = _scores(t["collusion"], m.predict_proba(_X(t))[:, 1])
    it = L[L["source"] == "italy"]
    if len(it):
        rep["out_of_domain_italy"] = _scores(it["collusion"], m.predict_proba(_X(it))[:, 1])
    m = _model(seed).fit(_X(D), D["collusion"])          # final model on all training rows
    config.MODELS.mkdir(exist_ok=True)
    joblib.dump(m, config.MODELS / MODEL)
    (config.MODELS / "coalition_metrics.json").write_text(json.dumps(rep, indent=2))
    return rep


def predict(coalitions: pd.DataFrame) -> pd.Series:
    path = config.MODELS / MODEL
    if not len(coalitions) or not path.exists():
        return pd.Series(np.nan, index=coalitions.index)
    return pd.Series(joblib.load(path).predict_proba(_X(coalitions))[:, 1], index=coalitions.index)


if __name__ == "__main__":
    print(json.dumps(train(), indent=2))
