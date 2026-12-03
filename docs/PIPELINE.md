# Daily update pipeline

`pipeline/daily.py` keeps the data current without retraining by hand:

1. for every connected source (`ingest/sources/`, today: etender), fetch deals newer than the last synced date
   (state: `data/processed/pipeline_state.json`, 2-day overlap, de-duplicated by `deal_id`);
2. GetTrade details and the protocol PDF for the new lots only (cached in `data/raw/etender/`, <= 1 request/second;
   lots that failed on the network are retried next run);
3. parse protocols, append to `deals / lots / category_groups / bids / companies / parse_failures` (company keys are
   recomputed over all rows with the same code as `ingest.build_bids`);
4. full re-score (`scoring.build.run`, ~45-55 s) in a staging dir, then an atomic swap into `data/processed/`;
5. `first_seen_at` for every alert (SQLite `alerts_seen`) and a run record (SQLite `pipeline_runs`);
6. on the first run of a new month, or after 50 new investigator marks: retrain the bid models on the feedback
   (`ml.retrain`) before scoring (`--no-retrain` skips it).

A failed run leaves the existing data as it was. Re-running right away finds 0 new deals and does not re-score.
The pipeline never reads `validation/` data and never writes `validation/metrics.json`.

## Run

```powershell
.venv\Scripts\python.exe -X utf8 -m pipeline.daily                 # normal daily run
.venv\Scripts\python.exe -X utf8 -m pipeline.daily --dry-run       # only list the new deals
.venv\Scripts\python.exe -X utf8 -m pipeline.daily --limit 5       # quick test on 5 new deals
.venv\Scripts\python.exe -X utf8 -m pipeline.daily --since 2026-12-01
```
or `make daily`. Log: `data/reports/pipeline.log`. Status: `GET /api/v1/pipeline/status`.

## Schedule (06:00 Asia/Tashkent, UTC+5, no DST)

- **Inside the API**: start it with `SHAFFOF_SCHEDULER=1` (PowerShell: `$env:SHAFFOF_SCHEDULER = "1"`). The API runs
  `python -m pipeline.daily` as a subprocess every day at 06:00 and reloads the new data by itself.
- **cron** (server clock in Asia/Tashkent):
  `0 6 * * * cd /path/to/shaffof && .venv/bin/python -X utf8 -m pipeline.daily >> data/reports/cron.log 2>&1`
  (server in UTC: `0 1 * * *`)
- **Windows Task Scheduler**:
  `schtasks /Create /TN "Shaffof daily" /SC DAILY /ST 06:00 /TR "cmd /c cd /d C:\path\to\shaffof && .venv\Scripts\python.exe -X utf8 -m pipeline.daily"`

Use one of the three, not several (a lock file stops two runs at once anyway).

## Adding an exchange

Add one file to `ingest/sources/` with a `Source` subclass (see `ingest/sources/base.py`): `fetch_deals`,
`fetch_lot_details`, `fetch_protocol`, `status`. The registry finds it; the pipeline and `/pipeline/status` pick it
up. xarid.uzex.uz and xt-xarid.uz are stubs with status `needs_access` until official data access is granted.
