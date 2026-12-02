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

_Placeholder: only `make data` is wired up so far._

```bash
make data      # download etender deals + protocol sample, parse bids   (ingest/)
make features  # bid screens, behavior features, category norms        (features/)
make train     # bid classifier, anomaly model, graph                    (ml/, detectors/)
make score     # risk 0-100, alerts, overpayment                         (scoring/)
make metrics   # validation/metrics.json                                (validation/)
make dev       # API on :8000, frontend on :3000
```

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
