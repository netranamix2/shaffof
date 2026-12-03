"""Common interface for procurement data sources (exchanges / platforms).

Every source returns rows in our unified schema (docs/00_API_contract.md section 5), so the daily pipeline
(pipeline/daily.py) never knows which platform a row came from:
  fetch_deals(since)        -> DataFrame, deals.parquet columns (ingest.build_deals.COLS), deals on/after `since`
  fetch_lot_details(lot_id) -> dict, lots.parquet columns (ingest.details._row) or None
  fetch_protocol(lot_id)    -> ProtocolResult: raw bid rows (ingest.parse_protocols.parse_text) + problem text
  status()                  -> SourceStatus, no network calls (read from local state only)

Adding an exchange = one new module in ingest/sources/ with a subclass of Source; the registry
(ingest.sources.all_sources) finds it automatically. Rules for every adapter: <= 1 request/second per process,
cache raw responses on disk, never work around a site's protections (if a site blocks scripts, the adapter
is a stub with status "needs_access").
"""
from __future__ import annotations

import datetime as dt
from dataclasses import dataclass, field

import pandas as pd

NEEDS_ACCESS_NOTE = "Нужен официальный доступ к данным площадки"


@dataclass
class SourceStatus:
    id: str
    name: str
    status: str                       # connected | needs_access | error
    last_sync_at: str | None = None   # ISO, from the pipeline state
    deals_total: int | None = None
    note: str | None = None

    def as_dict(self) -> dict:
        return {"id": self.id, "name": self.name, "status": self.status, "last_sync_at": self.last_sync_at,
                "deals_total": self.deals_total, "note": self.note}


@dataclass
class ProtocolResult:
    lot_id: int
    rows: list = field(default_factory=list)   # parse_text rows (no company_key yet)
    problem: str = ""                           # "" = parsed cleanly; else the reason (goes to parse_failures.csv)
    available: bool = True                      # False: the source had no protocol for this lot (not an error)
    retry: bool = False                         # True: network failure, try again on the next run


class Source:
    id: str = ""
    name: str = ""
    order: int = 100          # display order in /pipeline/status
    connected: bool = False   # the daily pipeline only runs connected sources

    def fetch_deals(self, since: dt.date) -> pd.DataFrame:
        raise NotImplementedError

    def fetch_lot_details(self, lot_id: int) -> dict | None:
        raise NotImplementedError

    def fetch_protocol(self, lot_id: int) -> ProtocolResult:
        raise NotImplementedError

    def status(self, state: dict | None = None, deals_total: int | None = None) -> SourceStatus:
        """state: this source's entry from the pipeline state file; deals_total: rows of this portal in deals."""
        raise NotImplementedError


class StubSource(Source):
    """A platform we have no lawful automated access to yet. No network calls at all."""
    connected = False

    def _no_access(self):
        raise RuntimeError(f"{self.name}: {NEEDS_ACCESS_NOTE}")

    def fetch_deals(self, since):
        self._no_access()

    def fetch_lot_details(self, lot_id):
        self._no_access()

    def fetch_protocol(self, lot_id):
        self._no_access()

    def status(self, state=None, deals_total=None) -> SourceStatus:
        return SourceStatus(self.id, self.name, "needs_access", None, None, NEEDS_ACCESS_NOTE)
