"""In-memory store: reads the pipeline output (data/processed/scored) once at startup.

The API never reads data/synth/. Individuals (YTT) are never returned; names can be masked (X-Demo-Mask: 1).
"""
from __future__ import annotations

import hashlib
import hmac
import json
import math
import os
import re
import secrets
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
        self._build_key_mask(sup)

    # name:<real normalized name> keys carry the real name: under X-Demo-Mask they become stable pseudonyms
    MASK_PREFIX = "name:masked-"

    @staticmethod
    def _salt() -> bytes:
        env = os.environ.get("TRACER_MASK_SALT")
        if env:
            return env.encode()
        f = config.DATA / "mask_salt"                # server-side secret, gitignored; stable across restarts
        if not f.exists():
            f.write_text(secrets.token_hex(16))
        return f.read_text().strip().encode()

    def _build_key_mask(self, keys) -> None:
        salt = self._salt()
        names = sorted({k for k in keys if isinstance(k, str) and k.startswith("name:")
                        and not k.startswith(self.MASK_PREFIX)}, key=len, reverse=True)
        self.key_mask = {k: self.MASK_PREFIX + hmac.new(salt, k.encode(), hashlib.sha256).hexdigest()[:10]
                         for k in names}
        self.key_unmask = {v: k for k, v in self.key_mask.items()}
        # longest first, so a key that is a prefix of another never wins inside a longer string
        self._key_re = re.compile("|".join(re.escape(k) for k in names)) if names else None

    def resolve_key(self, key: str) -> str:
        """Input side: a masked key from a URL maps back to the real company key."""
        return self.key_unmask.get(key, key)

    def mask_str(self, v: str) -> str:
        if v in self.key_mask:
            return self.key_mask[v]
        if "name:" in v and self._key_re is not None:
            return self._key_re.sub(lambda m: self.key_mask[m.group(0)], v)
        return v

    def mask_json(self, o, names: dict | None = None):
        """Every name:* key in a response (values, object keys, inside longer strings) -> pseudonym; optional
        real display name -> masked display name replacements (for stored dossiers)."""
        if isinstance(o, dict):
            return {self.mask_str(k) if isinstance(k, str) else k: self.mask_json(v, names) for k, v in o.items()}
        if isinstance(o, list):
            return [self.mask_json(v, names) for v in o]
        if isinstance(o, str):
            v = self.mask_str(o)
            if names:
                for real, fake in names.items():
                    if real in v:
                        v = v.replace(real, fake)
            return v
        return o

    def lot_party_names(self, lot_id: str) -> dict:
        """Real names of everyone in a lot -> their masked display names (to scrub stored text)."""
        out = {}
        b = self.bids_by_lot.get(str(lot_id))
        if b is not None:
            for k, n in zip(b["company_key"], b["participant_name"]):
                fake = self.party(k, True)["name"]
                for real in {n, self.names.get(k)}:
                    if isinstance(real, str) and len(real) >= 4:
                        out[real] = fake
        if str(lot_id) in self.lots_idx.index:
            r = self.lots_idx.loc[str(lot_id)]
            for k, n, cust in [(r["customer_key"], r["customer_name"], True), (r["winner_key"], r["winner_name"], False)]:
                fake = self.party(k, True, customer=cust)["name"]
                for real in {n, self.names.get(k)}:
                    if isinstance(real, str) and len(real) >= 4:
                        out[real] = fake
        return dict(sorted(out.items(), key=lambda kv: -len(kv[0])))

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
_stamp: float | None = None


def _data_stamp() -> float | None:
    """mtime of scored/summary.json: the daily pipeline swaps scored/ as a whole, so this changes per update."""
    try:
        return (config.OUT / "summary.json").stat().st_mtime
    except OSError:
        return None


def get() -> Store:
    """The store; reloaded when the pipeline (cron or in-process scheduler) has published new data. If the reload
    fails (e.g. mid-swap), the previous store keeps serving."""
    global _store, _stamp
    stamp = _data_stamp()
    if _store is None or (stamp is not None and stamp != _stamp):
        try:
            _store, _stamp = Store(), stamp
        except Exception:
            if _store is None:
                raise
    return _store


def reload() -> Store:
    global _store, _stamp
    _store, _stamp = Store(), _data_stamp()
    return _store
