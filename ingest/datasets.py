"""Labeled bid-rigging datasets (Mendeley Data, CC BY 4.0) -> data/external/labeled_tenders.parquet

Step 1, download (plain HTTP, the official public API; no login, no browser needed):
  - list files: GET https://data.mendeley.com/public-api/datasets/<id>/files?folder_id=root&version=<v>
  - download:   each file's `download_url` (redirects to Mendeley's public S3 bucket)
  - <= 1 request/second, cached in data/external/raw/<dataset>/, SHA-256 checked against the API listing.
  If Mendeley ever starts answering with a login page or a browser challenge, the script stops and
  prints the dataset URL for a manual download into data/external/raw/<dataset>/. It never works around it.

Step 2, convert: see `convert()`. The published data are coalition-level screens, not raw bids.

Datasets
  x8jwmbcpgn v1: Imhof & Wallimann (2021), "Detecting bid-rigging coalitions in different countries
                 and auction formats", Int. Review of Law and Economics. Swiss, Japanese (Okinawa), Italian files.
                 Please cite the paper when using the data.

Usage (from repo root): python -X utf8 -m ingest.datasets [download|convert|all]
"""
import hashlib
import json
import sys
import time
from pathlib import Path

import pandas as pd
import requests

REPO = Path(__file__).resolve().parents[1]
EXT = REPO / "data" / "external"
RAW = EXT / "raw"
UA = "tracer-hackathon-datasets/0.1 (research; 1 req/s)"
DATASETS = {
    "x8jwmbcpgn": {"version": 1, "files": ["ReadMe.txt", "Swissdata.csv", "Swissdata_addpred.csv",
                                                "Japanesedata.csv", "Italiandata.csv", "Code_Imhof_Wallimann.R"],
                   "page": "https://data.mendeley.com/datasets/x8jwmbcpgn/1"},
}
_last = [0.0]


def _get(url, **kw):
    dt = time.time() - _last[0]
    if dt < 1.0:
        time.sleep(1.0 - dt)
    _last[0] = time.time()
    return requests.get(url, headers={"User-Agent": UA}, timeout=120, **kw)


class NeedsManualDownload(RuntimeError):
    pass


def _looks_blocked(r):
    ct = r.headers.get("content-type", "")
    return r.status_code in (401, 403, 429) or ("text/html" in ct and b"<html" in r.content[:2000].lower())


def download():
    for ds, meta in DATASETS.items():
        out = RAW / ds
        out.mkdir(parents=True, exist_ok=True)
        listing = out / "_files.json"
        if not listing.exists():
            r = _get(f"https://data.mendeley.com/public-api/datasets/{ds}/files",
                     params={"folder_id": "root", "version": meta["version"]})
            if r.status_code != 200 or "json" not in r.headers.get("content-type", ""):
                raise NeedsManualDownload(f"{ds}: file listing not available (HTTP {r.status_code}). "
                                          f"Download manually from {meta['page']} into {out}")
            listing.write_bytes(r.content)
        files = {f["filename"]: f for f in json.loads(listing.read_text(encoding="utf-8"))}
        for name in meta["files"]:
            f, path = files[name], out / name
            want = f["content_details"]["sha256_hash"]
            if path.exists() and hashlib.sha256(path.read_bytes()).hexdigest() == want:
                print(f"  cached  {ds}/{name}")
                continue
            r = _get(f["content_details"]["download_url"], allow_redirects=True)
            if r.status_code != 200 or _looks_blocked(r):
                raise NeedsManualDownload(f"{ds}/{name}: HTTP {r.status_code}, looks blocked. "
                                          f"Download manually from {meta['page']} into {out}")
            got = hashlib.sha256(r.content).hexdigest()
            if got != want:
                raise RuntimeError(f"{ds}/{name}: sha256 mismatch ({got} != {want})")
            path.write_bytes(r.content)
            print(f"  fetched {ds}/{name} ({len(r.content):,} bytes, sha256 ok)")


SOURCES = {"Swissdata.csv": "swiss", "Japanesedata.csv": "japan", "Italiandata.csv": "italy"}
SCREENS = ["cvbid", "skew1", "D", "RD1", "RDnorm", "RDalter", "Diffperc", "Spread", "Kolmo_stat"]


def convert():
    """IMPORTANT: the Mendeley files are NOT bid-level. Each row is a coalition of 3 firms
    (idfirm_, e.g. "(1,11,46)") with screens computed per tender and then summarised over the
    `number_project` tenders those firms bid on together (min3/max3/mean3/median3 of each screen),
    labeled cartelperiod 0/1. No raw bids are published, so cv/spd/... cannot be recomputed here.

    labeled_tenders.parquet (contract columns) takes the per-coalition MEDIAN tender:
      cv    = median3cvbid / 100     (file is in percent; checked: cv/spread ~ 0.4-0.5 in all 3 sets)
      spd   = median3Spread          ((max-min)/min, already a fraction)
      diffp = median3Diffperc / 100  ((2nd-1st)/1st, file is in percent; always <= max3Spread)
      rd    = median3RD1             ((2nd-1st) / sd of losing bids)
      skew  = median3skew1
      kurt, winner_to_start, n_bids: not in the data -> null
      tender_id = "<source>:<row>:<idfirm_>"; extra column n_tenders = number_project
    labeled_coalitions.parquet keeps all 36 screens + source/label, for training the way the paper does.
    """
    raw = RAW / "x8jwmbcpgn"
    parts = []
    for fname, src in SOURCES.items():
        x = pd.read_csv(raw / fname)
        x = x.dropna(subset=["cartelperiod"]).reset_index(drop=True)
        x.insert(0, "source", src)
        x.insert(1, "tender_id", [f"{src}:{i}:{f}" for i, f in zip(x.index, x.idfirm_.astype(str))])
        parts.append(x)
    full = pd.concat(parts, ignore_index=True)
    full["collusion"] = full.pop("cartelperiod").astype(int)
    full = full.drop(columns=["Country"]).rename(columns={"number_project": "n_tenders", "idfirm_": "coalition"})
    full["coalition"] = full["coalition"].astype(str)
    out = pd.DataFrame({
        "source": full.source, "tender_id": full.tender_id,
        "n_bids": pd.array([None] * len(full), dtype="Int64"),
        "cv": full.median3cvbid / 100, "spd": full.median3Spread, "diffp": full.median3Diffperc / 100,
        "rd": full.median3RD1, "kurt": float("nan"), "skew": full.median3skew1,
        "winner_to_start": float("nan"), "collusion": full.collusion, "n_tenders": full.n_tenders.astype(int),
    })
    EXT.mkdir(parents=True, exist_ok=True)
    out.to_parquet(EXT / "labeled_tenders.parquet", index=False)
    full.to_parquet(EXT / "labeled_coalitions.parquet", index=False)
    print(f"-> {EXT / 'labeled_tenders.parquet'}  ({len(out)} rows; coalition-level medians, not bid-level)")
    print(f"-> {EXT / 'labeled_coalitions.parquet'}  ({full.shape[1]} columns, all screens)")
    print(out.groupby("source").agg(rows=("collusion", "size"), cartel=("collusion", "sum"),
                                    cv=("cv", "median"), spd=("spd", "median"), diffp=("diffp", "median"),
                                    rd=("rd", "median"), skew=("skew", "median")).round(4).to_string())


if __name__ == "__main__":
    step = sys.argv[1] if len(sys.argv) > 1 else "all"
    try:
        if step in ("download", "all"):
            download()
        if step in ("convert", "all"):
            convert()
    except NeedsManualDownload as e:
        sys.exit(f"STOP: {e}")
