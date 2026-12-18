# File: scripts/windows/frontend.ps1
# Chuc nang: cai npm packages (lan dau) va chay Vite React development server.
# Chay o project root trong terminal VS Code thu hai.
# Frontend development: http://localhost:5173
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
Set-Location (Join-Path $Root 'frontend')
if (!(Get-Command npm -ErrorAction SilentlyContinue)) { throw 'Khong tim thay npm. Cai Node.js 22 LTS hoac phien ban Vite 7 ho tro.' }
if (!(Test-Path node_modules)) { npm install }
npm run dev
