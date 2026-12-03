"""xt-xarid.uz (Ministry of Finance procurement platform). Stub until official data access is granted;
no network calls here."""
from ingest.sources.base import StubSource


class XtXaridSource(StubSource):
    id = "xt_xarid"
    name = "xt-xarid.uz"
    order = 30
