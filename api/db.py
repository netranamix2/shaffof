"""SQLite: investigator feedback and generated dossiers (everything else is precomputed parquet)."""
from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone

import config

TZ = timezone(timedelta(hours=5))

SCHEMA = """
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tender_id TEXT NOT NULL, verdict TEXT NOT NULL, comment TEXT, user TEXT, created_at TEXT NOT NULL,
  used_in_training INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS feedback_tender ON feedback(tender_id);
CREATE TABLE IF NOT EXISTS dossiers (
  id TEXT PRIMARY KEY, tender_id TEXT NOT NULL, lang TEXT, created_at TEXT, body TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS dossiers_tender ON dossiers(tender_id);
CREATE TABLE IF NOT EXISTS pipeline_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at TEXT NOT NULL, finished_at TEXT, status TEXT NOT NULL,
  new_deals INTEGER DEFAULT 0, new_protocols INTEGER DEFAULT 0, parse_failures INTEGER DEFAULT 0,
  new_alerts INTEGER DEFAULT 0, new_high_risk INTEGER DEFAULT 0,
  sources TEXT, error TEXT, duration_s REAL, options TEXT
);
CREATE TABLE IF NOT EXISTS alerts_seen (
  lot_id TEXT PRIMARY KEY, first_seen_at TEXT NOT NULL, first_run_id INTEGER NOT NULL, level TEXT
);
CREATE TABLE IF NOT EXISTS model_versions (
  version TEXT PRIMARY KEY, trained_at TEXT NOT NULL, note TEXT
);
"""


def now_iso() -> str:
    return datetime.now(TZ).isoformat(timespec="seconds")


@contextmanager
def conn():
    config.DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(config.DB_PATH)
    c.row_factory = sqlite3.Row
    try:
        c.executescript(SCHEMA)
        yield c
        c.commit()
    finally:
        c.close()


def add_feedback(tender_id: str, verdict: str, comment: str | None, user: str | None = None) -> int:
    with conn() as c:
        c.execute("INSERT INTO feedback(tender_id, verdict, comment, user, created_at) VALUES (?,?,?,?,?)",
                  (tender_id, verdict, comment, user, now_iso()))
        return c.execute("SELECT COUNT(*) FROM feedback").fetchone()[0]


def latest_feedback() -> dict[str, dict]:
    """tender_id -> latest {verdict, comment}"""
    with conn() as c:
        rows = c.execute("SELECT tender_id, verdict, comment FROM feedback ORDER BY id").fetchall()
    return {r["tender_id"]: {"verdict": r["verdict"], "comment": r["comment"] or ""} for r in rows}


def all_feedback() -> list[dict]:
    with conn() as c:
        return [dict(r) for r in c.execute("SELECT * FROM feedback ORDER BY id").fetchall()]


def save_dossier(d: dict) -> None:
    with conn() as c:
        c.execute("INSERT OR REPLACE INTO dossiers(id, tender_id, lang, created_at, body) VALUES (?,?,?,?,?)",
                  (d["id"], d["tender_id"], d["lang"], d["created_at"], json.dumps(d, ensure_ascii=False)))


def get_dossier(did: str) -> dict | None:
    with conn() as c:
        r = c.execute("SELECT body FROM dossiers WHERE id=?", (did,)).fetchone()
    return json.loads(r["body"]) if r else None


def latest_dossier_id(tender_id: str) -> str | None:
    with conn() as c:
        r = c.execute("SELECT id FROM dossiers WHERE tender_id=? ORDER BY created_at DESC LIMIT 1",
                      (tender_id,)).fetchone()
    return r["id"] if r else None


def next_dossier_id() -> str:
    with conn() as c:
        n = c.execute("SELECT COUNT(*) FROM dossiers").fetchone()[0]
    return f"d_{n + 1}"


# ---------------------------------------------------------------- daily pipeline (pipeline/daily.py)
RUN_FIELDS = ["new_deals", "new_protocols", "parse_failures", "new_alerts", "new_high_risk"]


def start_run(options: dict) -> int:
    with conn() as c:
        cur = c.execute("INSERT INTO pipeline_runs(started_at, status, options) VALUES (?, 'running', ?)",
                        (now_iso(), json.dumps(options, ensure_ascii=False)))
        return cur.lastrowid


def finish_run(run_id: int, status: str, counts: dict, sources: dict, error: str | None, duration_s: float) -> None:
    with conn() as c:
        c.execute(f"UPDATE pipeline_runs SET finished_at=?, status=?, {', '.join(f'{f}=?' for f in RUN_FIELDS)}, "
                  "sources=?, error=?, duration_s=? WHERE id=?",
                  (now_iso(), status, *[int(counts.get(f, 0)) for f in RUN_FIELDS],
                   json.dumps(sources, ensure_ascii=False), error, round(duration_s, 1), run_id))


def fail_stale_runs(note: str) -> int:
    """Runs left 'running' by a killed process (called when no other run holds the lock)."""
    with conn() as c:
        return c.execute("UPDATE pipeline_runs SET status='failed', error=?, finished_at=? WHERE status='running'",
                         (note, now_iso())).rowcount


def runs(limit: int = 7) -> list[dict]:
    with conn() as c:
        return [dict(r) for r in c.execute("SELECT * FROM pipeline_runs ORDER BY id DESC LIMIT ?", (limit,))]


def last_data_run_id() -> int | None:
    """Latest successful run that brought new deals: its first-seen alerts are the 'new' ones. A re-run that found
    nothing does not change the data, so it does not reset what counts as new."""
    with conn() as c:
        r = c.execute("SELECT id FROM pipeline_runs WHERE status IN ('ok','partial') AND new_deals > 0 "
                      "ORDER BY id DESC LIMIT 1").fetchone()
    return r["id"] if r else None


def seen_alert_ids() -> set[str]:
    with conn() as c:
        return {r["lot_id"] for r in c.execute("SELECT lot_id FROM alerts_seen")}


def add_seen_alerts(items: list[tuple[str, str]], run_id: int, seen_at: str | None = None) -> None:
    """items: (lot_id, level). Existing lot ids keep their first_seen_at."""
    with conn() as c:
        c.executemany("INSERT OR IGNORE INTO alerts_seen(lot_id, first_seen_at, first_run_id, level) VALUES (?,?,?,?)",
                      [(str(l), seen_at or now_iso(), run_id, lv) for l, lv in items])


def new_alert_ids() -> set[str]:
    rid = last_data_run_id()
    if rid is None:
        return set()
    with conn() as c:
        return {r["lot_id"] for r in c.execute("SELECT lot_id FROM alerts_seen WHERE first_run_id=?", (rid,))}


def model_versions() -> list[dict]:
    with conn() as c:
        return [dict(r) for r in c.execute("SELECT * FROM model_versions ORDER BY trained_at DESC")]


def add_model_version(version: str, trained_at: str, note: str) -> None:
    with conn() as c:
        c.execute("INSERT OR IGNORE INTO model_versions(version, trained_at, note) VALUES (?,?,?)",
                  (version, trained_at, note))
