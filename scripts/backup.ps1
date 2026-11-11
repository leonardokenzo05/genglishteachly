# Backup completo do Supabase (banco + Storage) para .local-backups/<data>
# Uso: duplo clique em backup.cmd na raiz do projeto, ou: powershell -File scripts\backup.ps1
# Requisitos: Supabase CLI logado e linkado ao projeto (supabase login / supabase link), Docker Desktop instalado.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

function Fail($msg) {
    Write-Host ""
    Write-Host "ERRO: $msg" -ForegroundColor Red
    exit 1
}

function Run-Supabase {
    & supabase @args
    if ($LASTEXITCODE -ne 0) { Fail "comando falhou: supabase $($args -join ' ')" }
}

# 1. Garante que o Docker esta rodando
docker info *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Abrindo o Docker Desktop..." -ForegroundColor Yellow
    Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    $ok = $false
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Seconds 3
        docker info *> $null
        if ($LASTEXITCODE -eq 0) { $ok = $true; break }
    }
    if (-not $ok) { Fail "o Docker nao iniciou. Abra o Docker Desktop manualmente e rode de novo." }
}

# 2. Pasta do backup
$stamp = Get-Date -Format "yyyy-MM-dd_HHmm"
$dir = Join-Path $root ".local-backups\$stamp"
New-Item -ItemType Directory -Force $dir | Out-Null
Write-Host "Salvando backup em $dir" -ForegroundColor Cyan

# 3. Banco de dados
Write-Host "`n[1/4] Roles..." -ForegroundColor Cyan
Run-Supabase db dump --linked -f "$dir\roles.sql" --role-only
Write-Host "`n[2/4] Schema..." -ForegroundColor Cyan
Run-Supabase db dump --linked -f "$dir\schema.sql"
Write-Host "`n[3/4] Dados..." -ForegroundColor Cyan
Run-Supabase db dump --linked -f "$dir\data.sql" --use-copy --data-only

# 4. Storage (todos os buckets)
Write-Host "`n[4/4] Arquivos do Storage..." -ForegroundColor Cyan
$storageDir = Join-Path $dir "storage"
New-Item -ItemType Directory -Force $storageDir | Out-Null
$listJson = & supabase storage ls ss:/// --experimental --linked
if ($LASTEXITCODE -ne 0) { Fail "nao consegui listar os buckets do Storage" }
# O CLI as vezes responde em JSON ({"paths":["materials/",...]}) e as vezes em texto,
# um bucket por linha ("materials/"), dependendo do terminal. Aceita os dois formatos.
$listText = ($listJson | Out-String).Trim()
try {
    $buckets = ($listText | ConvertFrom-Json).paths
} catch {
    $buckets = $listText -split "\r?\n" | ForEach-Object { $_.Trim() } | Where-Object { $_ -match '/$' }
}
$buckets = @($buckets | ForEach-Object { $_.TrimEnd('/') } | Where-Object { $_ })
if ($buckets.Count -eq 0) { Fail "nenhum bucket encontrado no Storage. Saida do CLI: $listText" }
foreach ($b in $buckets) {
    Write-Host "  bucket: $b"
    # caminho relativo de proposito: o CLI confunde "C:\..." com um esquema de URL
    & supabase storage cp -r "ss:///$b" ".local-backups/$stamp/storage" --experimental --linked | Out-Null
    if ($LASTEXITCODE -ne 0) { Fail "falha ao baixar o bucket $b" }
}

# Resumo
$files = (Get-ChildItem $storageDir -Recurse -File | Measure-Object).Count
$sizeMB = [math]::Round(((Get-ChildItem $dir -Recurse -File | Measure-Object Length -Sum).Sum / 1MB), 2)
Write-Host ""
Write-Host "Backup concluido! ($sizeMB MB, $files arquivos do Storage)" -ForegroundColor Green
Write-Host $dir
