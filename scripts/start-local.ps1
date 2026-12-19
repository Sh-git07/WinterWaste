# WinterWaste — One-Command Local Backend Startup (PowerShell)
param(
  [switch]$Persist,
  [switch]$Pilot
)

$ErrorActionPreference = 'Stop'

Write-Host "1/5 Ensuring DynamoDB Local container (winterwaste-dynamodb) is running..." -ForegroundColor Cyan
$running = docker ps --filter "name=winterwaste-dynamodb" --filter "status=running" --format "{{.Names}}"
if (-not $running) {
  $exists = docker ps -a --filter "name=winterwaste-dynamodb" --format "{{.Names}}"
  if ($exists) {
    docker start winterwaste-dynamodb | Out-Null
  } else {
    if ($Persist) {
      Write-Host "Creating persistent DynamoDB Local container with volume winterwaste-ddb-data..." -ForegroundColor Cyan
      docker run -d --name winterwaste-dynamodb -p 8000:8000 -v winterwaste-ddb-data:/home/dynamodblocal/data amazon/dynamodb-local -jar DynamoDBLocal.jar -sharedDb -dbPath /home/dynamodblocal/data | Out-Null
    } else {
      docker run -d --name winterwaste-dynamodb -p 8000:8000 amazon/dynamodb-local -jar DynamoDBLocal.jar -sharedDb -inMemory | Out-Null
    }
  }
  Start-Sleep -Seconds 3
}

Write-Host "2/5 Checking env.json..." -ForegroundColor Cyan
if (-not (Test-Path "env.json")) {
  Copy-Item "env.example.json" "env.json"
  Write-Host "Created env.json from env.example.json — update JWT_SECRET and DEMO_PASSWORD before pilot use." -ForegroundColor Yellow
}

Write-Host "3/5 Creating table and seeding demo data..." -ForegroundColor Cyan
npm run create-table
npm run seed

Write-Host "4/5 Building AWS SAM Lambdas with esbuild..." -ForegroundColor Cyan
sam build

if ($Pilot) {
  Write-Host "4b/5 Building frontend production bundle for Pilot Mode..." -ForegroundColor Cyan
  npm --prefix frontend run build
  Write-Host "Starting Vite preview server on http://0.0.0.0:4173 (proxying /api -> 127.0.0.1:3000)..." -ForegroundColor Green
  Start-Process -FilePath "npm.cmd" -ArgumentList "--prefix","frontend","run","preview","--","--host","--port","4173" -NoNewWindow
}

Write-Host "5/5 Starting SAM Local API on http://127.0.0.1:3000 ..." -ForegroundColor Green
$leftover = @(docker ps -q --filter "ancestor=public.ecr.aws/lambda/nodejs:20-rapid-x86_64") | Where-Object { $_ }
foreach ($cid in $leftover) {
  docker rm -f $cid | Out-Null
}
Write-Host "Removed $($leftover.Count) leftover Lambda container(s)." -ForegroundColor Cyan
if (-not $Pilot) {
  Write-Host "In a second PowerShell terminal, start the Vite frontend:" -ForegroundColor Yellow
  Write-Host "  cd frontend; npm run dev" -ForegroundColor Yellow
} else {
  Write-Host "Pilot preview is running on http://localhost:4173 — expose via: cloudflared tunnel --url http://localhost:4173" -ForegroundColor Yellow
}
sam local start-api --env-vars env.json --warm-containers EAGER --port 3000
