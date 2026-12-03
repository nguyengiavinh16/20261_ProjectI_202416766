# File: scripts/windows/test.ps1
# Chuc nang: test Python API/ML, sau do build TypeScript/React.
# Chay sau khi cai dependency qua setup.ps1 va npm install.
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$Python = Join-Path $Root '.venv\Scripts\python.exe'
$env:PYTHONUTF8 = '1'
if (!(Test-Path $Python)) { throw 'Chua co virtual environment.' }
Set-Location (Join-Path $Root 'backend')
& $Python -m pytest tests -q
if ($LASTEXITCODE -ne 0) {throw 'Backend tests failed.'}
Set-Location (Join-Path $Root 'frontend')
npm run build
if ($LASTEXITCODE -ne 0) {throw 'Frontend build failed.'}
Write-Host 'All checks passed.' -ForegroundColor Green
