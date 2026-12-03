# Tracer

**An AI assistant for Competition Committee investigators that detects bid rigging in public procurement.** Built for the AI Competition & Consumer Protection Challenge 2026, challenge AI-10.

> Others show suspicion. We show evidence.

Every day, Tracer goes through all public procurement deals, finds tenders where the bidders appear to have agreed among themselves, and assembles a ready dossier for a Committee investigator: which collusion signals fired, which companies are linked, and how much the budget may have overpaid. It scores each tender on four independent evidence layers:

- **A. bid statistics** from the protocol PDFs (spread, winner gap, cover bids), with a classifier trained on public labeled cartel datasets;
- **B. behavior** across all deals (price near the start price, few bidders, customer–supplier concentration, submissions minutes apart);
- **C. the co-bidding graph** (groups, win rotation, perennial losers);
- **D. document metadata** (demo files only).

A "high" risk rating requires signals from at least two layers. Every signal is compared with the norm for its product category and links to a lot or protocol. The decision always stays with a person, and the investigator's verdicts (confirmed or false alarm) feed retraining.

Everything runs locally, with no external AI services. The real data comes from the public API of etender.uzex.uz; synthetic cartels are used only for validation and are labeled as such.

## Team

- **Akmal**: features, detectors, ML, scoring, dossier, API, validation
- **Hoji**: data ingest, demo documents, independent test generator (gen_b), frontend (team lead)
- **Fara & Suraye**: pitch, slides, business model, landing texts, manual review of top alerts

## How to run

Everything runs locally on one machine; no internet is needed once the data is in place.

### 1. Setup

```bash
python -m venv .venv && source .venv/bin/activate   # Python 3.11+
pip install -r requirements.txt
cd web && npm install && cd ..
```

### 2. Data

Data and trained models are gitignored. Either download fresh data with `make data` (slow, 1 req/s) or put the shared files here:

| File | Folder |
| --- | --- |
| `deals.parquet`, `bids.parquet`, `companies.parquet`, `category_groups.parquet`, `lots.parquet` (if available) | `data/processed/` |
| `labeled_tenders.parquet`, `labeled_coalitions.parquet` | `data/external/` |

### 3. Models and scores (about 30 seconds)

```bash
make train     # bid classifiers on Mendeley (Swiss + Japan): per-tender screens + 3-firm coalitions -> models/
make score     # features, signals A/B/C, risk 0-100, overpay -> data/processed/scored/
```

Re-run `make score` whenever new data arrives (for example `lots.parquet`).

Norms: every lot is compared with its real GetTrade category (from `lots.parquet`) when that category has 30+ lots in 12 months, otherwise with its category group. Signals that fire far more often in a category than overall (e.g. the same few appraisers in valuation services) lose points there, and the reason says so. Results are deterministic (fixed seeds, ordered graph).

### 4. Run

```bash
make api                   # API on :8000, Swagger at http://localhost:8000/docs
make api API_PORT=8010     # if port 8000 is busy
```

Frontend against the real API: create `web/.env.local`:

```
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
NEXT_PUBLIC_USE_MOCKS=false
```

then `cd web && npm run dev` (http://localhost:3000). `make dev` starts both at once.

The API is a local server: the machine running it must stay on. For the demo, run the API and the frontend on the presenting laptop.

### Other commands

```bash
make metrics             # gen_a synthetic cartels + validation/metrics.json (uses data/synth/gen_b/ when present)
python -m ml.retrain     # retrain on investigator feedback and rescore (also POST /api/v1/admin/retrain)
python -m validation.review_list   # top-20 real alerts -> validation/top20_for_review.csv for the manual review
make data                # download etender deals + protocol sample, parse bids (ingest/)
```

Optional: a local Ollama (`OLLAMA_URL`, `OLLAMA_MODEL`, default `qwen2.5:7b`) rewrites dossier wording with `use_llm=true`; every paragraph still goes through the fact validator, and the dossier works without it.

Data collection is polite: at most 1 request per second per process, everything is cached, and interrupted runs resume. xarid.uzex.uz only accepts browsers, so we don't scrape it.

## Docs

- [Idea](docs/01_Tracer_idea.md)
- [Architecture](docs/02_Tracer_architecture.md)
- [API contract](docs/00_API_contract.md): the source of truth between backend and frontend
- [Backend & ML guide](docs/03_Akmal_backend_ml.md)
- [Data & frontend guide](docs/04_Hoji_data_front.md)
- [Pitch & business guide](docs/05_Fara_Suraye.md)
- [etender endpoints](docs/etender_endpoints.md)
- [CLAUDE.md](CLAUDE.md)
