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
