# File: scripts/windows/setup.ps1
# Chuc nang: tao .venv Python 3.11 cho du an, bat UTF-8 va cai backend deps.
# Chay tu project root: powershell -ExecutionPolicy Bypass -File .\scripts\windows\setup.ps1
# Option -WithLstm de cai them PyTorch. Can Internet de pip/npm download packages.
param([switch]$WithLstm)
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
Set-Location $Root
$env:PYTHONUTF8 = '1'
$Python = Get-Command python -ErrorAction SilentlyContinue
if (-not $Python) { throw 'Khong tim thay python. Hay cai Python 3.11 va them vao PATH.' }
python --version
if (!(Test-Path '.venv\Scripts\python.exe')) { python -m venv .venv }
$VenvPython = Join-Path $Root '.venv\Scripts\python.exe'
& $VenvPython -m pip install --upgrade pip
& $VenvPython -m pip install -r backend/requirements.txt -r backend/requirements-dev.txt
if ($WithLstm) { & $VenvPython -m pip install -r backend/requirements-lstm.txt }
Write-Host 'Backend environment ready. Try scripts/windows/backend.ps1' -ForegroundColor Green
