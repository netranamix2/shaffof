# Shaffof

**Shaffof** ("transparent" in Uzbek) is an AI price-oversight platform. Large companies submit their price and cost reports to it. The Competition Committee sees where price growth is not explained by the market. Citizens can check prices and discounts themselves. Everything runs on models trained locally on real open market data: NarxStat regional prices, CBU exchange rates, World Bank / FAO commodity prices and the producer price index. No external AI services are used.

Built for the AI Competition & Consumer Protection Challenge 2026, Track 3 "AI for Market Monitoring" (AI-14 price monitoring and index, AI-12 fake discounts).

## Team

- **Akmal**: backend, ML, validation
- **Hoji**: data ingest, reference data, frontend (team lead)
- **Fara & Suraye**: pitch, slides, business model, landing texts

## How to run

_Placeholder, to be filled in as the pieces land._

```bash
make data      # download and build data
make train     # train models, compute signals
make seed      # demo companies and reports
make metrics   # validation/metrics.json
make dev       # backend on :8000, frontend on :3000
```

## Docs

- [Idea](docs/01_Shaffof_idea.md)
- [Architecture](docs/02_Shaffof_architecture.md)
- [API contract](docs/00_API_contract.md) (source of truth between backend and frontend)
- [Backend & ML guide](docs/03_Akmal_backend_ml.md)
- [Data & frontend guide](docs/04_Hoji_data_front.md)
- [Pitch & business guide](docs/05_Fara_Suraye.md)
- [CLAUDE.md](CLAUDE.md)
