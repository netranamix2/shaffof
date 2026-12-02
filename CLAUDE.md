# CLAUDE.md — Tracer (hackathon project)

## Who I am
- Hojiakbar Khakimov (Hoji), team lead. GitHub: https://github.com/86Hoji
- I speak casual Russian; write code, comments and commit messages in English. UI strings: Russian / Uzbek.

## What this account is for
This Claude account is ONLY for coding in this repo. The product is fixed in `docs/`:
- `docs/01_Tracer_idea.md`: what we build and why
- `docs/02_Tracer_architecture.md`: system design, detectors, screens, repo layout
- `docs/00_API_contract.md`: API and data formats. This is the source of truth between backend and frontend.
- `docs/03_Akmal_backend_ml.md`: backend/ML owner guide
- `docs/04_Hoji_data_front.md`: my guide (data, gen_b, frontend)
Do not redesign the product. Implement the spec; if something is unclear or contradicts the docs, ask me.

## Hackathon rules (hard)
- AI Competition & Consumer Protection Challenge 2026 (Uzbekistan Competition Committee). Challenge AI-10: bid rigging in public procurement.
- All code is written during the hackathon. Public repo, small frequent commits, each teammate from their own account.
- NO external AI APIs anywhere in the product. Optional local LLM (Ollama) only for dossier wording, always behind a fact validator; the dossier must work without it.
- Never invent data. Real data = etender.uzex.uz public API (DealsList, GetTrade, protocol PDFs). Synthetic cartels only for validation, always labeled.
- Polite scraping: max 1 request/second per process, cache everything, resume support. Do not bypass protections: xarid.uzex.uz rejects non-browser clients, so we do not scrape it.
- Privacy: never display individual entrepreneurs (YTT); demo mode masks company names (X-Demo-Mask: 1). No real company names on slides.
- Checkpoints: mid-check Dec 3 09:00; code freeze Dec 3 14:00; semifinal Dec 3 15:00.

## Product in one paragraph
Tracer is an AI assistant for a Competition Committee investigator. It scores every procurement tender for collusion using four evidence layers: (A) bid statistics from protocol PDFs (cv, spread, winner gap, relative distance, kurtosis, skewness; classifier trained on labeled Swiss/Japanese cartel datasets from Mendeley), (B) behavior on all deals (price near start, few bidders, customer–supplier concentration, fast submissions, equal prices, in-category anomaly), (C) co-bidding graph (communities, win rotation, perennial losers), (D) document metadata (demo files only). Every signal is compared to its category norm and comes with a reason and a reference to a lot or protocol. "high" risk requires signals from 2+ layers. It estimates overpayment against competitive lots of the category and generates a fact-checked dossier (ZRU-850 art. 19). Investigator feedback (confirmed / false alarm) is stored for retraining.

## Key sources
- etender API: api/common/DealsList (all deals), api/common/GetTrade (lot details), POST api/Protocol/DownloadPDF (keyword = lot id encrypted with the site's public RSA key, exactly like the site's own download button). Existing working code is in scratch/procurement_check/ (ENDPOINTS.md, polite.py, parse_protocols.py).
- Compare bid prices WITHOUT VAT (some protocols score on ex-VAT prices).
- Losing bidders have names only (no INN): company_key = inn:<INN> or name:<normalized name>.

## How to work with me
- Big change → short plan → my OK → code. Small fixes → just do.
- One task at a time; commit after each working step.
- Every number on slides and the landing page comes from validation/metrics.json or the API. Never hardcode results.

## Security
- GitHub auth via gh (already set up as 86Hoji). NEVER put passwords, tokens or keys in files, commits or chat. Use .env (gitignored) if a secret is ever needed.

## Team ownership
- Akmal: features/, detectors/, ml/, scoring/, dossier/, api/, validation/ (except gen_b.py), models/
- Hoji: ingest/, data/demo_docs/, validation/gen_b.py (must NOT read gen_a.py, detectors/ or ml/), web/, scripts/
- Fara & Suraye: pitch, slides, business model, landing texts, manual review of top alerts (no code)
- Shared contract `docs/00_API_contract.md`: change it only after telling the team.
