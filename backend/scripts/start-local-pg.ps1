param(
  [int]$Port = 5432,
  [string]$User = "wms",
  [string]$Password = "wms123",
  [string]$Database = "wms_demo"
)
$ErrorActionPreference = "Stop"
$Root = "D:\WMS\wms-demo"
$Tools = Join-Path $Root ".tools"
$PgDir = Join-Path $Tools "pgsql"
$DataDir = Join-Path $Tools "pgdata"
$ZipPath = Join-Path $Tools "pgsql-binaries.zip"
$ZipUrl = "https://get.enterprisedb.com/postgresql/postgresql-16.6-1-windows-x64-binaries.zip"
New-Item -ItemType Directory -Force -Path $Tools | Out-Null
if (-not (Test-Path (Join-Path $PgDir "bin\pg_ctl.exe"))) {
  Write-Host "Downloading PostgreSQL binaries..."
  if (-not (Test-Path $ZipPath)) { Invoke-WebRequest -Uri $ZipUrl -OutFile $ZipPath -UseBasicParsing }
  Write-Host "Extracting..."
  Expand-Archive -Path $ZipPath -DestinationPath $Tools -Force
  $extracted = Get-ChildItem $Tools -Directory | Where-Object { $_.Name -like "pgsql*" } | Select-Object -First 1
  if ($extracted -and $extracted.FullName -ne $PgDir) {
    if (Test-Path $PgDir) { Remove-Item $PgDir -Recurse -Force }
    Rename-Item $extracted.FullName "pgsql"
  }
}
$pgBin = Join-Path $PgDir "bin"
$pgCtl = Join-Path $pgBin "pg_ctl.exe"
$initdb = Join-Path $pgBin "initdb.exe"
$psql = Join-Path $pgBin "psql.exe"
$env:PATH = "$pgBin;$env:PATH"
if (-not (Test-Path $DataDir)) {
  Write-Host "Initializing database cluster..."
  & $initdb -D $DataDir -U postgres -E UTF8 --locale=C -A trust
  Add-Content (Join-Path $DataDir "postgresql.conf") "`nport = $Port"
  Add-Content (Join-Path $DataDir "postgresql.conf") "listen_addresses = 'localhost'"
}
$running = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if (-not $running) {
  Write-Host "Starting PostgreSQL on port $Port..."
  & $pgCtl -D $DataDir -l (Join-Path $Tools "pg.log") start
  Start-Sleep -Seconds 4
}
Write-Host "Creating role and database..."
& $psql -h localhost -p $Port -U postgres -d postgres -c "CREATE ROLE $User LOGIN PASSWORD '$Password';" 2>$null
& $psql -h localhost -p $Port -U postgres -d postgres -c "CREATE DATABASE $Database OWNER $User;" 2>$null
& $psql -h localhost -p $Port -U postgres -d postgres -c "GRANT ALL PRIVILEGES ON DATABASE $Database TO $User;" 2>$null
& $psql -h localhost -p $Port -U postgres -d postgres -c "CREATE DATABASE wms_shadow OWNER $User;" 2>$null
& $psql -h localhost -p $Port -U postgres -d postgres -c "GRANT ALL PRIVILEGES ON DATABASE wms_shadow TO $User;" 2>$null
Write-Host "PostgreSQL ready on port $Port (databases: $Database, wms_shadow)"