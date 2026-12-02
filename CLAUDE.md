# CLAUDE.md — Shaffof (hackathon project)

## Who I am
- Hojiakbar Khakimov (Hoji), team lead. GitHub: https://github.com/86Hoji
- I speak casual Russian; write code, comments and commit messages in English. UI strings: Russian / Uzbek.

## What this account is for
This Claude account is ONLY for coding in this repo. The product is fixed in `docs/`:
- `docs/01_Shaffof_idea.md`: what we build and why
- `docs/02_Shaffof_architecture.md`: system design, pages, repo layout
- `docs/00_API_contract.md`: API and data formats. This is the source of truth between backend and frontend.
- `docs/03_Akmal_backend_ml.md`: backend/ML owner guide
- `docs/04_Hoji_data_front.md`: my guide (reference data, data ingest, gen_b, frontend)
Do not redesign the product. Implement the spec; if something is unclear or contradicts the docs, ask me.

## Hackathon rules (hard)
- AI Competition & Consumer Protection Challenge 2026 (Uzbekistan Competition Committee), Track 3 "AI for Market Monitoring" (AI-14 price monitoring + index, AI-12 fake discounts).
- All code is written during the hackathon. Public repo, small frequent commits with clear messages (judges read the history).
- Models are trained LOCALLY. NO external AI APIs (OpenAI/Anthropic/etc.) anywhere in the product. Optional local LLM via Ollama only for rephrasing explanation text, with a validator that checks numbers and law refs are unchanged.
- Never invent data. Synthetic data only for company quarterly reports and store price histories (discounts). Always label it synthetic; companies are anonymized ("Company A/B/C"); never attach violations to real registry companies.
- Checkpoints: mid-check Dec 3 09:00; code freeze Dec 3 14:00; semifinal Dec 3 15:00.

## Product in one paragraph
Shaffof is a standalone AI price-oversight PLATFORM with three cabinets.
- Company cabinet: dominant companies submit quarterly price/cost reports and get a pre-check (legal obligations + a general "claimed cost growth diverges from market" message, NO thresholds, NO market numbers).
- Competition Committee cabinet: priority queue; a case card for each report (claimed vs market cost growth, price corridor, regional synthetic twin, rockets & feathers, legal flags with law references, consumer overpayment, append-only warning log, proposed measure with norm and deadline; a human decides); market monitoring (price index, forecast with 90% corridor, map, signals); discount checks; model validation page.
- Public portal: regional price index/map and a fake-discount checker per CM decree No.662.
All market logic is trained on real open data (NarxStat weekly retail prices by region/district, World Bank/FAO commodity prices × CBU FX, NarxStat PPI). Integration with the Committee's Fair Tech system via API is a roadmap step, NOT part of the hackathon build.

## Modules
- ingest/ (Hoji): narxstat, narxstat_ppi, cbu, worldbank, fao, registry, uzex snapshot, geo, build_panel, report
- data/*.csv (Hoji): goods_map, events, legal_flags, real_cases, benchmarks/cost_shares
- features/, ml/ (Akmal): cost index, LightGBM quantile + conformal corridor (h=1,2,4,8), synthetic-control twin (districts as donors, placebo p-values), asymmetric ECM (rockets & feathers, CI, "not confirmed" if CI includes 0), change points, coordination signal, chain price index (PKM-716 basket), PKM-716 threshold
- checks/, scoring/, texts/ (Akmal): legal flags (late_publication, late_notice, late_report, missing_calculation, off_exchange_sale, volume_cut_price_up, data_gaps), market flags (cost_claim_gap, price_above_corridor, twin_gap, feathers, sharp_jump_716, coordination_signal), priority, overpayment, measures, ru/uz templates
- discounts/ (Akmal): rule_662, which serves both the Committee and the public portal
- validation/: gen_a, baselines, run_metrics → metrics.json (Akmal); gen_b (Hoji, must NOT read gen_a.py or ml/)
- api/ (Akmal): FastAPI + SQLite (warning_log INSERT-only); web/ (Hoji): Next.js: landing, /demo, company, committee, public

## Key sources
- NarxStat: https://narx.stat.uz/api/export/weekly.csv?date=YYYY-MM-DD (`;`, header `sana;mahsulot_kodi;mahsulot;birlik;toifa;daraja;saoto;hudud;viloyat_saoto;viloyat;narx_som`). Codes: 174 sugar, 1301 cotton oil, 1302 sunflower oil, 4001/4002 flour, 114 bread (regulated). PPI: /api/statistics/industry
- CBU: https://cbu.uz/ru/arkhiv-kursov-valyut/json/USD/YYYY-MM-DD/
- World Bank Pink Sheet monthly xlsx; FAO food price index CSV
- Config: CBU policy rate 0.14, BRV 440,000 sum, PP-3386 = 37 active goods.
- Save every download to data/raw/ so the demo works offline.

## How to work with me
- Big change → short plan → my OK → code. Small fixes → just do.
- One task at a time; commit after each working step.
- Every number on slides and the landing page comes from metrics.json or the API. Never hardcode results.

## Security
- Auth to GitHub via `gh auth login` or SSH. NEVER put passwords, tokens or keys in this file, the repo, commits or chat. Use .env (gitignored) if a secret is ever needed.

## Team ownership
- Akmal: features/, ml/, checks/, scoring/, discounts/, texts/, api/, seed/, validation/ (except gen_b.py), models/
- Hoji: ingest/, data/*.csv, validation/gen_b.py, web/, scripts/
- Fara & Suraye: pitch, slides, business model, landing texts (no code)
- Shared contract `docs/00_API_contract.md`: change it only after telling the team.
