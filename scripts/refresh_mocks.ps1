# Refresh web/mocks from a running backend (default http://localhost:8000/api/v1).
# Snapshots into a temp dir first; web/mocks is only touched if the snapshot succeeds.
# Endpoints the backend does not serve yet (e.g. /pipeline/status) keep their current mock file.
#
#   powershell -ExecutionPolicy Bypass -File scripts\refresh_mocks.ps1 [-Api http://localhost:8000/api/v1]
param([string]$Api = "http://localhost:8000/api/v1")
$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$Py = if ($env:PYTHON) { $env:PYTHON } else { "python" }

try {
    Invoke-RestMethod -Uri "$Api/health" -TimeoutSec 5 | Out-Null
} catch {
    Write-Error "Backend is not reachable at $Api (start it first, e.g. on port 8000). Nothing changed."
    exit 1
}

$Tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("shaffof_mocks_" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $Tmp | Out-Null
try {
    Write-Host "Snapshot $Api -> $Tmp"
    $env:PYTHONIOENCODING = "utf-8"
    & $Py (Join-Path $Root "scripts\snapshot_api.py") --api $Api --out $Tmp
    if ($LASTEXITCODE -ne 0) { throw "snapshot_api.py failed (exit $LASTEXITCODE); web/mocks unchanged." }

    $files = Get-ChildItem -Path $Tmp -Filter *.json
    Copy-Item -Path $files.FullName -Destination (Join-Path $Root "web\mocks") -Force
    Write-Host "Copied $($files.Count) files into web/mocks:"
    git -C $Root status --short -- web/mocks
    Write-Host "Check the diff (no real company names: everything is fetched with X-Demo-Mask: 1), then commit."
} finally {
    Remove-Item -Recurse -Force $Tmp -ErrorAction SilentlyContinue
}
