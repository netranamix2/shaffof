"""Retrain on investigator feedback: confirmed -> collusion=1, false_alarm -> 0 (needs_more is ignored).

Feedback lots that have protocol bids become extra labeled rows (source="feedback") for the bid models;
then the pipeline is re-run so risk scores pick up the new models.
Usage: python -m ml.retrain     (also: POST /api/v1/admin/retrain)
"""
from __future__ import annotations

import json

import pandas as pd

import config
from api import db
from ml import train_bids


def feedback_rows() -> pd.DataFrame:
    fb = pd.DataFrame(db.all_feedback())
    if fb.empty:
        return pd.DataFrame()
    fb = fb[fb["verdict"].isin(["confirmed", "false_alarm"])].drop_duplicates("tender_id", keep="last")
    sc_path = config.OUT / "screens.parquet"
    if fb.empty or not sc_path.exists():
        return pd.DataFrame()
    sc = pd.read_parquet(sc_path)
    sc["lot_id"] = sc["lot_id"].astype(str)
    rows = fb.merge(sc, left_on="tender_id", right_on="lot_id", how="inner")
    rows = rows.dropna(subset=train_bids.FEATS["m2"])
    return pd.DataFrame({"source": "feedback", "tender_id": "feedback:" + rows["tender_id"],
                         "n_bids": rows["n_bids"], "cv": rows["cv"], "spd": rows["spd"], "diffp": rows["diffp"],
                         "rd": rows["rd"], "kurt": rows["kurt"], "skew": rows["skew"],
                         "collusion": (rows["verdict"] == "confirmed").astype(int), "n_tenders": 1})


def main(rescore: bool = True) -> dict:
    extra = feedback_rows()
    report = train_bids.train(extra)
    used = list(extra["tender_id"].str[9:]) if len(extra) else []
    if rescore:
        from scoring.build import run
        run(verbose=False)
    with db.conn() as c:
        if used:
            c.executemany("UPDATE feedback SET used_in_training=1 WHERE tender_id=?", [(u,) for u in used])
        total = c.execute("SELECT COUNT(*) FROM feedback").fetchone()[0]
    return {"feedback_total": total, "used_in_training": len(used),
            "bid_model_test_roc_auc": report["models"]["m2"]["test"]["roc_auc"], "rescored": rescore}


if __name__ == "__main__":
    print(json.dumps(main(), indent=2))
