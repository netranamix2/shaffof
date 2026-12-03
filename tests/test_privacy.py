"""Privacy under X-Demo-Mask (default): no real company name and no raw name:* key in API responses.

Starts the API on a free port, takes a tender, its group and a company that include bidders keyed by name
(name:<real normalized name>), and scans the JSON of /alerts, the tender, the group, the company, the graph,
a dossier (made with the mask on, and one made with the mask off then fetched with it on) and /market/overview
for any real name from companies.parquet (and customer names from deals). Individuals must not appear at all.

Run: python tests/test_privacy.py      (or: python -m pytest tests/test_privacy.py)
"""
from __future__ import annotations

import json
import os
import socket
import subprocess
import sys
import time
from pathlib import Path

import pandas as pd
import requests

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO))
import config  # noqa: E402

MIN_LEN = 8          # shorter names ("OK", "Agro") match ordinary words and would give false alarms


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _real_names() -> set[str]:
    c = pd.read_parquet(config.PROC / "companies.parquet")
    names = set()
    for col in ["display_name", "name_norm"]:
        names |= {n for n in c[col].dropna().astype(str) if len(n) >= MIN_LEN}
    for a in c["aliases"].dropna():
        vals = list(a) if not isinstance(a, str) else json.loads(a) if a.startswith("[") else [a]
        names |= {str(n) for n in vals if len(str(n)) >= MIN_LEN}
    d = pd.read_parquet(config.PROC / "deals.parquet", columns=["customer_name"])
    names |= {n for n in d["customer_name"].dropna().astype(str).unique() if len(n) >= 12}
    return names


def _individual_keys() -> set[str]:
    c = pd.read_parquet(config.PROC / "companies.parquet")
    return set(c.loc[c["is_individual"].astype(bool), "company_key"])


def _pick() -> tuple[str, str]:
    """A risky tender with a name:* bidder that belongs to a group."""
    L = pd.read_parquet(config.OUT / "lots.parquet")
    B = pd.read_parquet(config.PROC / "bids.parquet")
    shown = B[~B["disqualified"].fillna(0).astype(bool)]          # the tender card lists only these bidders
    lots = set(shown.loc[shown["company_key"].astype(str).str.startswith("name:"), "lot_id"].astype(str))
    c = L[L["lot_id"].astype(str).isin(lots) & L["group_id"].notna()].sort_values("risk", ascending=False)
    r = c.iloc[0]
    return str(r["lot_id"]), str(r["group_id"])


def _collect(base: str) -> dict:
    H = {"X-Demo-Mask": "1"}
    lot, gid = _pick()
    out = {"alerts": requests.get(f"{base}/alerts", params={"limit": 500}, headers=H).json(),
           "market": requests.get(f"{base}/market/overview", headers=H).json()}
    t = requests.get(f"{base}/tenders/{lot}", headers=H).json()
    out["tender"] = t
    out["group"] = g = requests.get(f"{base}/groups/{gid}", headers=H).json()
    masked = [m["key"] for m in g["members"] if m["key"].startswith("name:")]
    masked += [b["company"]["key"] for b in t["bids"] if b["company"]["key"].startswith("name:")]
    assert masked, "test needs at least one name:* company in the tender or group"
    key = masked[0]
    c = requests.get(f"{base}/companies/{key}", headers=H)
    assert c.status_code == 200, f"masked key does not resolve: {key} -> {c.status_code}"
    out["company"] = c.json()
    gr = requests.get(f"{base}/graph", params={"center": key}, headers=H)
    assert gr.status_code == 200, f"graph does not resolve masked center {key}"
    out["graph"] = gr.json()
    out["dossier"] = requests.post(f"{base}/tenders/{lot}/dossier", headers=H).json()
    # a dossier made with the mask off, then read with the mask on
    raw = requests.post(f"{base}/tenders/{lot}/dossier", headers={"X-Demo-Mask": "0"}).json()
    out["dossier_stored"] = requests.get(f"{base}/dossiers/{raw['id']}", headers=H).json()
    out["_masked_key"] = key
    return out


def _strings(o):
    if isinstance(o, dict):
        for k, v in o.items():
            yield str(k)
            yield from _strings(v)
    elif isinstance(o, list):
        for v in o:
            yield from _strings(v)
    elif isinstance(o, str):
        yield o


def _scan(responses: dict) -> list[str]:
    """Every string value, and every run of 1-8 consecutive words inside it, is looked up in the set of real
    names (lowercased): exact matches and names embedded in longer text (reasons, dossier paragraphs)."""
    names = {n.lower().strip() for n in _real_names()}
    max_words = 8
    indiv = _individual_keys()
    problems = []
    for ep, obj in responses.items():
        if ep.startswith("_"):
            continue
        for v in _strings(obj):
            if v.startswith("name:") and not v.startswith("name:masked-"):
                problems.append(f"{ep}: raw key {v[:40]}")
            if "name:" in v and "name:masked-" not in v and not v.startswith("name:"):
                problems.append(f"{ep}: raw key inside text {v[:60]}")
            if v in indiv:
                problems.append(f"{ep}: individual {v}")
            low = v.lower().strip()
            if low in names:
                problems.append(f"{ep}: real name '{v}'")
                continue
            words = low.replace("«", " ").replace("»", " ").replace('"', " ").split()
            for i in range(len(words)):
                for j in range(i + 1, min(len(words), i + max_words) + 1):
                    cand = " ".join(words[i:j])
                    if len(cand) >= MIN_LEN and cand in names:
                        problems.append(f"{ep}: real name '{cand}' in '{v[:60]}'")
    return problems


def test_no_real_names_under_mask():
    port = _free_port()
    base = f"http://127.0.0.1:{port}/api/v1"
    env = {**os.environ, "OLLAMA_URL": "http://127.0.0.1:9"}          # never call a real LLM from the test
    p = subprocess.Popen([sys.executable, "-m", "uvicorn", "api.main:app", "--port", str(port)], cwd=REPO,
                         env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(60):
            try:
                if requests.get(f"{base}/health", timeout=1).ok:
                    break
            except requests.RequestException:
                time.sleep(0.5)
        resp = _collect(base)
        problems = _scan(resp)
        assert not problems, "privacy leaks:\n" + "\n".join(problems[:30])
        # the same company keeps the same pseudonym across endpoints
        key = resp["_masked_key"]
        assert resp["company"]["key"] == key
        assert any(nd["id"] == key for nd in resp["graph"]["nodes"])
        print(f"OK: {len(resp) - 1} responses scanned, masked key example {key}")
    finally:
        p.terminate()
        p.wait(timeout=10)


if __name__ == "__main__":
    test_no_real_names_under_mask()
