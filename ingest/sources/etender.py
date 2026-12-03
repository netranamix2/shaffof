"""etender.uzex.uz adapter: wraps the existing ingest code (deals list, GetTrade details, protocol PDFs, parser).

- one Polite client per process (ingest.protocols.http): <= 1 request/second for everything this adapter does
- raw caches: data/raw/etender/details/trade_<lot>.json (shared with ingest.details),
  data/raw/etender/protocols/protocol_<lot>.pdf (+ .notpdf when the site answers with something else),
  protocols_text/<lot>.txt and protocols_parsed/<lot>.json (ingest.protocols.parse_lot);
  every run's DealsList pages: data/raw/etender/deals_daily/<run time>/page_<from>.json
- a lot whose files are cached costs no request, so a failed run resumes where it stopped
"""
from __future__ import annotations

import datetime as dt
import json
import time

import pandas as pd

from ingest import build_deals, details, protocols
from ingest.categories import group_of
from ingest.polite import API, atomic_write
from ingest.sources.base import ProtocolResult, Source, SourceStatus

RAW = protocols.RAW                       # data/raw/etender
DETAILS = RAW / "details"
DAILY = RAW / "deals_daily"
PAGE = 500
MAX_PAGES = 400                           # safety stop (200k deals) for a very old --since


class EtenderSource(Source):
    id = "etender"
    name = "etender.uzex.uz"
    order = 10
    connected = True

    def __init__(self):
        self.http = protocols.http        # shared 1 req/s limiter (also used by protocols.get_pdf/parse_lot)

    @property
    def n_requests(self) -> int:
        return self.http.n_requests

    # ---------------------------------------------------------------- deals
    def fetch_deals(self, since: dt.date, log=print) -> pd.DataFrame:
        """DealsList is newest first: page until a page reaches back before `since`. Pages are kept per run."""
        run_dir = DAILY / time.strftime("%Y%m%d_%H%M%S")
        run_dir.mkdir(parents=True, exist_ok=True)
        raw, frm, cutoff = [], 1, since.isoformat()
        for _ in range(MAX_PAGES):
            status, data = self.http.request("POST", f"{API}/common/DealsList",
                                             {"From": frm, "To": frm + PAGE - 1, "System_Id": 0})
            if status != 200:
                raise RuntimeError(f"DealsList from={frm}: HTTP {status}")
            rows = json.loads(data.decode("utf-8"))
            atomic_write(run_dir / f"page_{frm:06d}.json", data)
            raw += rows
            oldest = min((r["deal_date"] for r in rows), default="")
            log(f"  etender DealsList from={frm}: {len(rows)} rows, oldest {oldest[:19]}")
            if not rows or oldest[:10] < cutoff or len(rows) < PAGE:
                break
            frm += PAGE
        df = build_deals.normalize(raw)
        return df[df["deal_date"] >= pd.Timestamp(since)].reset_index(drop=True)

    # ---------------------------------------------------------------- lot details (GetTrade)
    def _trade(self, lot_id: int) -> tuple[dict | None, bool]:
        """(trade json, retry). Cached in details/ (or the older protocols lots/ cache)."""
        for p in (DETAILS / f"trade_{lot_id}.json", protocols.LOTS / f"trade_{lot_id}.json"):
            if p.exists():
                try:
                    t = json.loads(p.read_text(encoding="utf-8"))
                    if isinstance(t, dict):
                        return t, False
                except ValueError:
                    pass
        status, data = self.http.request("GET", f"{API}/common/GetTrade/{lot_id}/0")
        if status != 200:
            return None, status is None or status >= 500
        try:
            t = json.loads(data.decode("utf-8"))
        except ValueError:
            return None, False
        if not isinstance(t, dict):
            return None, False
        DETAILS.mkdir(parents=True, exist_ok=True)
        atomic_write(DETAILS / f"trade_{lot_id}.json", data)
        return t, False

    def fetch_lot_details(self, lot_id: int) -> dict | None:
        t, retry = self._trade(lot_id)
        if t is None:
            return {"_retry": True} if retry else None
        row = details._row(t)
        g = group_of(row["category"]) if row["category"] else "other"
        if g == "other":
            g = group_of(row["description"])
        row["category_group"] = g
        return row

    # ---------------------------------------------------------------- protocol PDF -> bid rows
    def fetch_protocol(self, lot_id: int) -> ProtocolResult:
        pdf, bad = protocols.PDFS / f"protocol_{lot_id}.pdf", protocols.PDFS / f"protocol_{lot_id}.notpdf"
        if not pdf.exists():
            if bad.exists():
                return ProtocolResult(lot_id, [], "protocol download not a PDF", available=False)
            status, data = self.http.request("POST", f"{API}/Protocol/DownloadPDF/",
                                             {"keyword": protocols.keyword(lot_id), "lang": 2})
            if status is None or status >= 500:
                return ProtocolResult(lot_id, [], f"protocol download failed (HTTP {status})", retry=True)
            if status != 200 or not data or data[:4] != b"%PDF":
                atomic_write(bad, (data or b"")[:5000])
                return ProtocolResult(lot_id, [], "protocol download not a PDF", available=False)
            atomic_write(pdf, data)
        res = protocols.parse_lot(lot_id, pdf)
        return ProtocolResult(lot_id, res.get("rows") or [], res.get("problem") or "")

    # ---------------------------------------------------------------- status (no network)
    def status(self, state=None, deals_total=None) -> SourceStatus:
        state = state or {}
        return SourceStatus(self.id, self.name, "connected", state.get("last_sync_at"), deals_total, None)
