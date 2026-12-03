"""Save live API responses into web/mocks/ as the offline fallback (NEXT_PUBLIC_USE_MOCKS=true).

Run with the backend up:  python scripts/snapshot_api.py [--api http://localhost:8000/api/v1] [--out DIR]
(or scripts/refresh_mocks.sh / .ps1, which snapshot into a temp dir and copy into web/mocks on success)

Everything is fetched with X-Demo-Mask: 1, so the committed mocks carry masked company names.
Writes:
  health.json, dashboard.json, market.json, validation.json
  pipeline_status.json, model_info.json   (kept as is if the backend does not serve them yet)
  alerts.json            first 200 alerts by risk
  tender.json            the default demo case (497687)
  tenders_extra.json     {tender_id: tender} for the other demo cases and the top alerts
  group.json, groups.json   group of the default case; {group_id: group} for all snapshotted tenders
  companies.json         {company_key: company} for bidders of the demo cases and their group members
  dossier.json, dossier_uz.json, dossiers.json   dossiers (ru/uz) of the demo cases
  documents_set_*.json, documents_check.json      POST /documents/check on the public demo sets
"""

from __future__ import annotations

import argparse
import json
import mimetypes
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MOCKS = ROOT / "web" / "mocks"
DEMO_DOCS = ROOT / "web" / "public" / "demo_docs"

DEMO_TENDERS = ["497687", "521509", "492525"]
TOP_TENDERS = 50  # tenders behind the first page of the alerts feed, so the preview pane works offline
DEMO_SETS = ["set_collusion", "set_honest", "set_borderline"]


class Api:
    def __init__(self, base: str):
        self.base = base.rstrip("/")

    def call(self, method: str, path: str, body: bytes | None = None, content_type: str | None = None):
        headers = {"X-Demo-Mask": "1", "Accept": "application/json"}
        if content_type:
            headers["Content-Type"] = content_type
        req = urllib.request.Request(self.base + path, data=body, method=method, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            print(f"  ! {method} {path}: HTTP {e.code}", file=sys.stderr)
            return None

    def get(self, path: str, **params):
        q = urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
        return self.call("GET", path + (f"?{q}" if q else ""))

    def post(self, path: str, **params):
        q = urllib.parse.urlencode(params)
        return self.call("POST", path + (f"?{q}" if q else ""), body=b"")

    def upload(self, path: str, files: list[Path]):
        boundary = uuid.uuid4().hex
        parts: list[bytes] = []
        for f in files:
            ctype = mimetypes.guess_type(f.name)[0] or "application/octet-stream"
            parts.append(
                (
                    f"--{boundary}\r\n"
                    f'Content-Disposition: form-data; name="files"; filename="{f.name}"\r\n'
                    f"Content-Type: {ctype}\r\n\r\n"
                ).encode("utf-8")
                + f.read_bytes()
                + b"\r\n"
            )
        body = b"".join(parts) + f"--{boundary}--\r\n".encode()
        return self.call("POST", path, body=body, content_type=f"multipart/form-data; boundary={boundary}")


# Bidders without an INN are keyed "name:<normalized real name>", and the demo mask does not
# cover keys. The committed snapshot replaces them with stable pseudonyms ("name:masked-7").
_PSEUDO: dict[str, str] = {}


def _pseudo(key: str) -> str:
    if key not in _PSEUDO:
        _PSEUDO[key] = f"name:masked-{len(_PSEUDO) + 1}"
    return _PSEUDO[key]


def mask_keys(x):
    if isinstance(x, dict):
        return {(_pseudo(k) if k.startswith("name:") else k): mask_keys(v) for k, v in x.items()}
    if isinstance(x, list):
        return [mask_keys(v) for v in x]
    if isinstance(x, str) and x.startswith("name:"):
        return _pseudo(x)
    return x


OUT = MOCKS  # --out: scripts/refresh_mocks.* write to a temp dir first and copy only after success


def save(name: str, data) -> None:
    data = mask_keys(data)
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"  wrote {name}")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default="http://localhost:8000/api/v1")
    ap.add_argument("--out", type=Path, default=MOCKS, help="output directory (default: web/mocks)")
    args = ap.parse_args()
    global OUT
    OUT = args.out
    OUT.mkdir(parents=True, exist_ok=True)
    api = Api(args.api)

    health = api.get("/health")
    if not health:
        print("Backend is not reachable; nothing written.", file=sys.stderr)
        return 1
    save("health.json", health)
    for name, path in [
        ("dashboard.json", "/dashboard/summary"),
        ("market.json", "/market/overview"),
        ("validation.json", "/validation"),
        # Daily pipeline + model lifecycle; on HTTP 404 the committed placeholder file is kept.
        ("pipeline_status.json", "/pipeline/status"),
        ("model_info.json", "/model/info"),
    ]:
        data = api.get(path)
        if data is not None:
            save(name, data)
        else:
            print(f"  skipped {name} (endpoint not available; the existing mock stays)")

    alerts = api.get("/alerts", sort="-risk", limit=200, offset=0)
    save("alerts.json", alerts)

    ids = list(DEMO_TENDERS)
    for a in alerts["items"][:TOP_TENDERS]:
        if a["tender_id"] not in ids:
            ids.append(a["tender_id"])
    tenders = {}
    for tid in ids:
        t = api.get(f"/tenders/{tid}")
        if t:
            tenders[tid] = t
    save("tender.json", tenders[DEMO_TENDERS[0]])
    save("tenders_extra.json", {k: v for k, v in tenders.items() if k != DEMO_TENDERS[0]})

    groups = {}
    for t in tenders.values():
        gid = (t.get("group") or {}).get("id")
        if gid and gid not in groups:
            g = api.get(f"/groups/{gid}")
            if g:
                groups[gid] = g
    first_gid = (tenders[DEMO_TENDERS[0]].get("group") or {}).get("id")
    if first_gid in groups:
        save("group.json", groups[first_gid])
    save("groups.json", groups)

    keys: list[str] = []
    for tid in DEMO_TENDERS:
        t = tenders.get(tid)
        if not t:
            continue
        keys += [b["company"]["key"] for b in t.get("bids", [])]
        gid = (t.get("group") or {}).get("id")
        if gid in groups:
            keys += [m["key"] for m in groups[gid]["members"]]
    companies = {}
    for k in dict.fromkeys(keys):
        c = api.get(f"/companies/{urllib.parse.quote(k, safe='')}")
        if c:
            companies[k] = c
    save("companies.json", companies)

    dossiers: dict[str, dict] = {}
    for tid in DEMO_TENDERS:
        for lang in ("ru", "uz"):
            d = api.post(f"/tenders/{tid}/dossier", lang=lang, use_llm="false")
            if d:
                dossiers[f"{tid}:{lang}"] = d
    save("dossiers.json", dossiers)
    if f"{DEMO_TENDERS[0]}:ru" in dossiers:
        save("dossier.json", dossiers[f"{DEMO_TENDERS[0]}:ru"])
    if f"{DEMO_TENDERS[0]}:uz" in dossiers:
        save("dossier_uz.json", dossiers[f"{DEMO_TENDERS[0]}:uz"])

    for s in DEMO_SETS:
        files = sorted((DEMO_DOCS / s).iterdir())
        res = api.upload("/documents/check", files)
        if res:
            save(f"documents_set_{s.removeprefix('set_')}.json", res)
            if s == "set_collusion":
                save("documents_check.json", res)

    print(f"Done: {len(tenders)} tenders, {len(groups)} groups, {len(companies)} companies, {len(dossiers)} dossiers.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
