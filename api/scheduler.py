"""Optional in-process scheduler: runs the daily pipeline at 06:00 Asia/Tashkent.

Enabled only with SHAFFOF_SCHEDULER=1. The pipeline runs as a subprocess (`python -m pipeline.daily`), so a crash
or memory spike there never takes the API down; the API picks up the new data by itself (api.store.get).
Equivalent without the API:
  cron (server in UTC+5):  0 6 * * *  cd /path/to/shaffof && .venv/bin/python -X utf8 -m pipeline.daily
  Windows Task Scheduler:  see docs/PIPELINE.md
"""
from __future__ import annotations

import subprocess
import sys
import threading
import time

import config
from pipeline import lifecycle

_thread: threading.Thread | None = None


def _loop():
    while True:
        wait = (lifecycle.next_run_at() - lifecycle.now()).total_seconds()
        time.sleep(max(1.0, wait))
        try:
            subprocess.run([sys.executable, "-X", "utf8", "-m", "pipeline.daily"], cwd=config.REPO, check=False)
        except Exception as e:  # keep the scheduler alive; the run record (if any) has the details
            print(f"scheduler: pipeline failed to start: {e}", flush=True)
        time.sleep(61)          # never twice in the same minute


def start() -> bool:
    global _thread
    if not lifecycle.scheduler_enabled() or _thread is not None:
        return False
    _thread = threading.Thread(target=_loop, name="shaffof-daily", daemon=True)
    _thread.start()
    print(f"scheduler: daily pipeline at {lifecycle.iso(lifecycle.next_run_at())}", flush=True)
    return True
