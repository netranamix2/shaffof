"""Polite HTTP client for apietender.uzex.uz: <= 1 request/second per process, retries, atomic cached writes."""
import json
import os
import re
import time
from pathlib import Path

import requests

API = "https://apietender.uzex.uz/api"
UA = "shaffof-feasibility-check/0.1 (hackathon research; 1 req/s)"


class Polite:
    def __init__(self, log_path, min_interval=1.0, timeout=120):
        self.s = requests.Session()
        self.s.headers.update({"User-Agent": UA, "Origin": "https://etender.uzex.uz",
                               "Referer": "https://etender.uzex.uz/"})
        self.min_interval, self.timeout, self._last = min_interval, timeout, 0.0
        self.log_path = Path(log_path)
        self.log_path.parent.mkdir(parents=True, exist_ok=True)
        self.n_requests = 0

    def _wait(self):
        dt = time.time() - self._last
        if dt < self.min_interval:
            time.sleep(self.min_interval - dt)
        self._last = time.time()

    def _log(self, **kw):
        kw["t"] = time.strftime("%Y-%m-%dT%H:%M:%S")
        with self.log_path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(kw, ensure_ascii=False) + "\n")

    def request(self, method, url, body=None, retries=4):
        """Returns (status, bytes) or (None, None) after all retries failed."""
        for attempt in range(1, retries + 1):
            self._wait()
            self.n_requests += 1
            try:
                r = self.s.request(method, url, json=body, timeout=self.timeout)
            except requests.RequestException as e:
                self._log(url=url, status=None, attempt=attempt, error=str(e)[:300])
                time.sleep(min(60, 5 * 2 ** attempt))
                continue
            hdr = {k: v for k, v in r.headers.items() if re.search(r"rate|retry|limit", k, re.I)}
            self._log(url=url, status=r.status_code, bytes=len(r.content), attempt=attempt,
                      secs=round(r.elapsed.total_seconds(), 2), headers=hdr or None)
            if r.status_code == 200:
                return 200, r.content
            if r.status_code in (429, 500, 502, 503, 504):
                time.sleep(min(300, int(r.headers.get("Retry-After", 5 * 2 ** attempt))))
                continue
            return r.status_code, r.content
        return None, None


def atomic_write(path, data: bytes):
    path = Path(path)
    tmp = path.with_suffix(path.suffix + ".part")
    tmp.write_bytes(data)
    os.replace(tmp, path)
