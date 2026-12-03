"""Schedule and model lifecycle shared by the daily pipeline and the API (/pipeline/status, /model/info).

Tashkent is UTC+5 all year (no DST), so a fixed offset is exact and needs no tz database.
"""
from __future__ import annotations

import json
import os
from datetime import datetime, timedelta

import config
from api import db

TZ = db.TZ
RUN_HOUR = 6
SCHEDULE_TEXT = "Ежедневно в 06:00 (Ташкент)"
MODEL_FILES = ["bids_m2.joblib", "bids_m3.joblib", "coalition.joblib"]
RETRAIN_AFTER_MARKS = 50
RETRAIN_POLICY = "Раз в месяц или после 50 новых отметок инспекторов"
TRAINING_DATA = ("Imhof & Wallimann (Mendeley): обучение — Швейцария и Япония, проверка — Италия; "
                 "нормы и пороги откалиброваны на данных etender.uzex.uz")


def iso(t: datetime | None) -> str | None:
    return t.astimezone(TZ).isoformat(timespec="seconds") if t else None


def now() -> datetime:
    return datetime.now(TZ)


def scheduler_enabled() -> bool:
    return os.environ.get("SHAFFOF_SCHEDULER") == "1"


def next_run_at(after: datetime | None = None) -> datetime:
    t = (after or now()).astimezone(TZ)
    run = t.replace(hour=RUN_HOUR, minute=0, second=0, microsecond=0)
    return run if run > t else run + timedelta(days=1)


# ---------------------------------------------------------------- model
def trained_at() -> datetime | None:
    """Real modification time of the trained model files (the newest one)."""
    ts = [(config.MODELS / f).stat().st_mtime for f in MODEL_FILES if (config.MODELS / f).exists()]
    return datetime.fromtimestamp(max(ts), TZ).replace(microsecond=0) if ts else None


def current_version(note: str | None = None) -> str | None:
    """Version = training date + sequence number that day, e.g. 2026.12.03-1. Each new set of model files
    (new mtime) is registered once in model_versions, which is the history."""
    ta = trained_at()
    if ta is None:
        return None
    ta_iso = iso(ta)
    known = db.model_versions()
    for v in known:
        if v["trained_at"] == ta_iso:
            return v["version"]
    day = ta.strftime("%Y.%m.%d")
    n = 1 + sum(1 for v in known if v["version"].startswith(day + "-"))
    version = f"{day}-{n}"
    db.add_model_version(version, ta_iso, note or (
        "Модель ставок и коалиционная модель (картели Швейцарии и Японии); "
        f"пороги риска {config.LEVEL_HIGH} / {config.LEVEL_MEDIUM}"))
    return version


def feedback_counts(since: datetime | None) -> dict:
    fb = db.all_feedback()
    after = 0
    for f in fb:
        try:
            if since is None or datetime.fromisoformat(f["created_at"]) > since:
                after += 1
        except (TypeError, ValueError):
            after += 1
    return {"total": len(fb), "confirmed": sum(f["verdict"] == "confirmed" for f in fb),
            "false_alarm": sum(f["verdict"] == "false_alarm" for f in fb), "since_last_training": after}


def _monthly_due(ta: datetime) -> datetime:
    first = (ta.replace(day=1) + timedelta(days=32)).replace(day=1)
    return first.replace(hour=RUN_HOUR, minute=0, second=0, microsecond=0)


def retrain_eta(ta: datetime | None, since_marks: int) -> datetime | None:
    """Retraining runs inside the daily pipeline: on the first run of a new month after training, or on the next
    run once 50 new investigator marks have come in."""
    if ta is None:
        return None
    due = _monthly_due(ta)
    if since_marks >= RETRAIN_AFTER_MARKS or due <= now():
        return next_run_at()
    return due


def retrain_due() -> bool:
    ta = trained_at()
    if ta is None:
        return False
    return feedback_counts(ta)["since_last_training"] >= RETRAIN_AFTER_MARKS or now() >= _monthly_due(ta)


def model_info() -> dict:
    ta = trained_at()
    version = current_version()
    fb = feedback_counts(ta)
    m = json.loads(config.METRICS.read_text(encoding="utf-8")) if config.METRICS.exists() else {}
    val = {
        "recall_at_fpr_5": m.get("synthetic_in_real", {}).get("ours", {}).get("recall_at_fpr5"),
        "roc_auc_coalition": m.get("labeled", {}).get("coalition_model", {}).get("roc_auc"),
        "source": "validation/metrics.json",
    }
    eta = retrain_eta(ta, fb["since_last_training"])
    return {
        "version": version,
        "trained_at": iso(ta),
        "training_data": TRAINING_DATA,
        "thresholds": {"high": config.LEVEL_HIGH, "medium": config.LEVEL_MEDIUM,
                       "min_layers_for_high": config.MIN_LAYERS_HIGH},
        "validation": val,
        "feedback": fb,
        "next_retrain": {"policy": RETRAIN_POLICY, "eta": iso(eta)},
        "history": [{"version": v["version"], "trained_at": v["trained_at"], "note": v["note"] or ""}
                    for v in db.model_versions()],
    }
