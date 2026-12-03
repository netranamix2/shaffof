PYTHON ?= python
API_PORT ?= 8000

.PHONY: data features train score metrics dev api pipeline daily

# Download all etender deals + the protocol sample, parse bids (ingest/). Resumable, 1 req/s.
data:
	$(PYTHON) -X utf8 -m ingest.deals
	$(PYTHON) -X utf8 -m ingest.protocols

# Bid screens, behavior features, category norms (features/)
features:
	$(PYTHON) -c "from features.common import load_deals, load_bids; from features import bid_screens; d=load_deals(); s=bid_screens.build(load_bids()); print(len(d), 'lots,', len(s), 'lots with bid screens')"

# Bid classifiers on Mendeley: per-tender screens and 3-firm coalitions (ml/)
train:
	$(PYTHON) -m ml.train_bids
	$(PYTHON) -m ml.train_coalitions

# Risk 0-100, two-layer rule, alerts, overpayment (scoring/)
score:
	$(PYTHON) -m scoring.build
	$(PYTHON) -m ml.explain

# validation/metrics.json (validation/)
metrics:
	$(PYTHON) -m validation.gen_a --seed 1
	$(PYTHON) -m validation.run_metrics --gen gen_b

# API on :8000 and frontend on :3000
dev:
	$(PYTHON) -m uvicorn api.main:app --host 0.0.0.0 --port $(API_PORT) & cd web && npm run dev

# API only (backend)
api:
	$(PYTHON) -m uvicorn api.main:app --host 0.0.0.0 --port $(API_PORT) --reload

# Daily incremental update: new deals, details, protocols, re-score (docs/PIPELINE.md)
daily:
	$(PYTHON) -X utf8 -m pipeline.daily

# features + models + scores in one go (no downloads)
pipeline: train score
