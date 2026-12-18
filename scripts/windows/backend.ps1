# File: scripts/windows/backend.ps1
# Chuc nang: khoi dong FastAPI tu dung Python .venv, khong can Activate.ps1.
# Chay o project root: .\scripts\windows\backend.ps1
# Backend development: http://127.0.0.1:8000/docs
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$Python = Join-Path $Root '.venv\Scripts\python.exe'
if (!(Test-Path $Python)) { throw 'Chua co .venv. Hay chay scripts/windows/setup.ps1.' }
$env:PYTHONUTF8 = '1'
Set-Location (Join-Path $Root 'backend')
& $Python -m uvicorn app.main:app --reload --port 8000
