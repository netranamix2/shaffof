"""xarid.uzex.uz (UZEX auctions and e-shop). Stub: the site rejects non-browser clients, and we do not work
around that (scratch/procurement_check/ENDPOINTS.md). Needs an official data agreement; no network calls here."""
from ingest.sources.base import StubSource


class XaridSource(StubSource):
    id = "xarid"
    name = "xarid.uzex.uz"
    order = 20
