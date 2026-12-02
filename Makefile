PYTHON ?= python

.PHONY: data features train score metrics dev

# Download all etender deals + the protocol sample, parse bids (ingest/). Resumable, 1 req/s.
data:
	$(PYTHON) -X utf8 -m ingest.deals
	$(PYTHON) -X utf8 -m ingest.protocols

# Bid screens, behavior features, category norms (features/)
features:
	@echo "TODO: make features"

# Bid classifier (Mendeley), anomaly model, co-bidding graph (ml/, detectors/)
train:
	@echo "TODO: make train"

# Risk 0-100, two-layer rule, alerts, overpayment (scoring/)
score:
	@echo "TODO: make score"

# validation/metrics.json (validation/)
metrics:
	@echo "TODO: make metrics"

# API on :8000 and frontend on :3000
dev:
	@echo "TODO: make dev"
