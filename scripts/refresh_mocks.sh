#!/usr/bin/env bash
# Refresh web/mocks from a running backend (default http://localhost:8000/api/v1).
# Snapshots into a temp dir first; web/mocks is only touched if the snapshot succeeds.
# Endpoints the backend does not serve yet (e.g. /pipeline/status) keep their current mock file.
#
#   scripts/refresh_mocks.sh [API_URL]
set -euo pipefail

API="${1:-http://localhost:8000/api/v1}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PY="${PYTHON:-python}"
command -v "$PY" >/dev/null 2>&1 || PY=python3

if ! curl -fsS -m 5 "$API/health" >/dev/null; then
  echo "Backend is not reachable at $API (start it first, e.g. on port 8000). Nothing changed." >&2
  exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "Snapshot $API -> $TMP"
"$PY" "$ROOT/scripts/snapshot_api.py" --api "$API" --out "$TMP"

cp "$TMP"/*.json "$ROOT/web/mocks/"
echo "Copied $(ls "$TMP"/*.json | wc -l | tr -d ' ') files into web/mocks:"
git -C "$ROOT" status --short -- web/mocks
echo "Check the diff (no real company names: everything is fetched with X-Demo-Mask: 1), then commit."
