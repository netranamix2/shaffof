"""In-memory store: reads the pipeline output (data/processed/scored) once at startup.

The API never reads data/synth/. Individuals (YTT) are never returned; names can be masked (X-Demo-Mask: 1).
"""
from __future__ import annotations

import json
import math
from functools import cached_property

import pandas as pd

import config


def _j(x):
    return json.loads(x) if isinstance(x, str) else x


def clean(v):
    """JSON-safe scalar."""
    if v is None:
        return None
    if isinstance(v, float):
        return None if math.isnan(v) or math.isinf(v) else v
    if hasattr(v, "item"):
        return clean(v.item())
    if v is pd.NaT:
        return None
    try:
        if pd.isna(v):
            return None
    except (TypeError, ValueError):
        pass
    return v


class Store:
    def __init__(self):
        o = config.OUT
        self.lots = pd.read_parquet(o / "lots.parquet")
        self.lots["lot_id"] = self.lots["lot_id"].astype(str)
        self.lots_idx = self.lots.set_index("lot_id", drop=False)
        self.signals = pd.read_parquet(o / "signals.parquet")
        self.signals["lot_id"] = self.signals["lot_id"].astype(str)
        self.sig_by_lot = {k: g for k, g in self.signals.groupby("lot_id")}
        norms = pd.read_parquet(o / "norms.parquet")
        if "norm_key" not in norms:                 # scores built before per-category norms
            norms["norm_key"] = norms["category_group"]
        self.norms = norms.set_index("norm_key")    # group codes + 'cat:<real category>' rows
        self.screens = pd.read_parquet(o / "screens.parquet").set_index("lot_id")
        self.groups = pd.read_parquet(o / "groups.parquet")
        if len(self.groups):
            for c in ["perennial_losers", "top_customers", "lots"]:
                self.groups[c] = self.groups[c].apply(_j)
            self.groups = self.groups.set_index("group_id", drop=False)
        self.members = pd.read_parquet(o / "group_members.parquet")
        self.group_edges = pd.read_parquet(o / "group_edges.parquet")
        self.graph_edges = pd.read_parquet(o / "graph_edges.parquet")
        self.summary = json.loads((o / "summary.json").read_text())

        self.deals = pd.read_parquet(config.PROC / "deals.parquet")
        self.deals["lot_id"] = self.deals["lot_id"].astype(str)
        self.bids = pd.read_parquet(config.PROC / "bids.parquet")
        self.bids = self.bids[self.bids["company_key"].notna()].copy()
        self.bids["lot_id"] = self.bids["lot_id"].astype(str)
        self.bids_by_lot = {k: g for k, g in self.bids.groupby("lot_id")}
        self.companies = pd.read_parquet(config.PROC / "companies.parquet").set_index("company_key", drop=False)
        self.parse_failures = 0
        pf = config.PROC / "parse_failures.csv"
        if pf.exists():
            self.parse_failures = sum(1 for _ in pf.open(encoding="utf-8")) - 1
        self._build_names()

    # ---------------- names, masking, privacy
    def _build_names(self):
        names = {}
        for k, n in zip(self.companies["company_key"], self.companies["display_name"]):
            names[k] = n
        for k, n in zip("inn:" + self.deals["customer_inn"].astype(str), self.deals["customer_name"]):
            names.setdefault(k, n)
        self.names = names
        self.individual = set(self.companies.loc[self.companies["is_individual"].astype(bool), "company_key"])
        self.individual |= set(self.bids.loc[self.bids["is_individual"].astype(bool), "company_key"])
        w = self.deals[self.deals["winner_is_individual"].astype(bool)]
        self.individual |= set("inn:" + w["winner_inn"].dropna().astype(str))
        # stable mask numbers: companies by key order, customers separately
        sup = sorted(set(self.companies["company_key"]) | set(self.bids["company_key"]))
        cus = sorted(set("inn:" + self.deals["customer_inn"].astype(str)))
        self.mask_sup = {k: i for i, k in enumerate(sup, 1)}
        self.mask_cus = {k: i for i, k in enumerate(cus, 1)}

    def is_individual(self, key) -> bool:
        return key in self.individual

    def party(self, key, mask: bool, customer: bool = False, name: str | None = None) -> dict:
        if key is None:
            return {"key": "", "name": "—"}
        if self.is_individual(key):
            return {"key": "individual", "name": "ИП (скрыто)"}
        if mask:
            if customer:
                return {"key": key, "name": f"Заказчик {self.mask_cus.get(key, 0)}"}
            return {"key": key, "name": f"Компания {self.mask_sup.get(key, 0)}"}
        return {"key": key, "name": name or self.names.get(key, key)}

    # ---------------- derived
    @cached_property
    def company_stats(self) -> pd.DataFrame:
        """participations (protocols + won deals), wins (deals)."""
        part = self.bids.drop_duplicates(["lot_id", "company_key"])[["lot_id", "company_key"]]
        won = self.deals.dropna(subset=["winner_inn"])
        won = pd.DataFrame({"lot_id": won["lot_id"], "company_key": "inn:" + won["winner_inn"].astype(str)})
        allp = pd.concat([part, won]).drop_duplicates()
        s = pd.DataFrame({"participations": allp.groupby("company_key").size(),
                          "wins": won.drop_duplicates().groupby("company_key").size()}).fillna(0).astype(int)
        return s

    @cached_property
    def member_groups(self) -> dict:
        return self.members.groupby("company_key")["group_id"].apply(list).to_dict()

    @cached_property
    def alert_lots(self) -> pd.DataFrame:
        """Lots that have at least one signal (individual winners already excluded by the pipeline)."""
        return self.lots[self.lots["risk"] > 0]


_store: Store | None = None


def get() -> Store:
    global _store
    if _store is None:
        _store = Store()
    return _store


def reload() -> Store:
    global _store
    _store = Store()
    return _store
