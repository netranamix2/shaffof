"""Layer A classifier: trained on labeled cartel data (Mendeley: Swiss + Japan), applied to our protocols.

Two models because most Uzbek protocols have only 2 priced bids:
  m2: cv, spd, diffp            (any lot with 2+ bids)
  m3: cv, spd, diffp, rd, skew  (lots with 3+ bids)
The labeled rows are coalition-level medians of per-tender screens (see docs/00_API_contract.md, 5);
we treat them as a typical tender of that coalition. Italy is kept as an extra out-of-domain test.

Usage: python -m ml.train_bids   -> models/bids_m2.joblib, models/bids_m3.joblib, models/bids_metrics.json
"""
from __future__ import annotations

import json

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import precision_score, recall_score, roc_auc_score
from sklearn.model_selection import train_test_split

import config

FEATS = {"m2": ["cv", "spd", "diffp"], "m3": ["cv", "spd", "diffp", "rd", "skew"]}
TRAIN_SOURCES = ["swiss", "japan"]


def load_labeled(extra: pd.DataFrame | None = None) -> pd.DataFrame:
    L = pd.read_parquet(config.EXT / "labeled_tenders.parquet")
    if extra is not None and len(extra):
        L = pd.concat([L, extra], ignore_index=True)
    return L


def _model(seed=0):
    return RandomForestClassifier(n_estimators=400, min_samples_leaf=3, class_weight="balanced",
                                  random_state=seed, n_jobs=-1)


def _scores(y, p):
    pred = (p >= 0.5).astype(int)
    return {"precision": round(float(precision_score(y, pred, zero_division=0)), 3),
            "recall": round(float(recall_score(y, pred, zero_division=0)), 3),
            "roc_auc": round(float(roc_auc_score(y, p)), 3) if len(set(y)) > 1 else None}


def train(extra: pd.DataFrame | None = None, seed: int = 0) -> dict:
    L = load_labeled(extra)
    tr_all = L[L["source"].isin(TRAIN_SOURCES)]
    fb = L[L["source"] == "feedback"]            # investigator verdicts: always in training, never in the test
    report = {"train_sources": TRAIN_SOURCES, "feedback_rows": int(len(fb)), "models": {}}
    config.MODELS.mkdir(exist_ok=True)
    for name, feats in FEATS.items():
        D = tr_all.dropna(subset=feats)
        tr, te = train_test_split(D, test_size=0.25, stratify=D["source"] + D["collusion"].astype(str),
                                  random_state=seed)
        F = fb.dropna(subset=feats)
        tr = pd.concat([tr, F], ignore_index=True)
        D = pd.concat([D, F], ignore_index=True)
        m = _model(seed).fit(tr[feats], tr["collusion"])
        p = m.predict_proba(te[feats])[:, 1]
        rep = {"features": feats, "train_size": len(tr), "test_size": len(te), "test": _scores(te["collusion"], p)}
        for src in TRAIN_SOURCES:
            t = te[te["source"] == src]
            rep[f"test_{src}"] = _scores(t["collusion"], m.predict_proba(t[feats])[:, 1])
        it = L[L["source"] == "italy"].dropna(subset=feats)
        if len(it):
            rep["out_of_domain_italy"] = _scores(it["collusion"], m.predict_proba(it[feats])[:, 1])
        # final model on all training rows
        m = _model(seed).fit(D[feats], D["collusion"])
        joblib.dump(m, config.MODELS / f"bids_{name}.joblib")
        report["models"][name] = rep
    (config.MODELS / "bids_metrics.json").write_text(json.dumps(report, indent=2))
    return report


def predict(screens: pd.DataFrame) -> pd.Series:
    """p_collusion per lot: m3 where rd/skew exist, else m2; NaN for lots with < 2 bids."""
    out = pd.Series(np.nan, index=screens.index)
    for name in ["m2", "m3"]:
        path = config.MODELS / f"bids_{name}.joblib"
        if not path.exists():
            continue
        m = joblib.load(path)
        feats = FEATS[name]
        ok = screens[feats].notna().all(axis=1)
        if ok.any():
            out[ok] = m.predict_proba(screens.loc[ok, feats])[:, 1]
    return out


if __name__ == "__main__":
    print(json.dumps(train(), indent=2))
