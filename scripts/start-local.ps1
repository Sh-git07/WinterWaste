# WinterWaste — One-Command Local Backend Startup (PowerShell)
$ErrorActionPreference = 'Stop'

Write-Host "1/5 Ensuring DynamoDB Local container (winterwaste-dynamodb) is running..." -ForegroundColor Cyan
$running = docker ps --filter "name=winterwaste-dynamodb" --filter "status=running" --format "{{.Names}}"
if (-not $running) {
  $exists = docker ps -a --filter "name=winterwaste-dynamodb" --format "{{.Names}}"
  if ($exists) {
    docker start winterwaste-dynamodb | Out-Null
  } else {
    docker run -d --name winterwaste-dynamodb -p 8000:8000 amazon/dynamodb-local -jar DynamoDBLocal.jar -sharedDb -inMemory | Out-Null
  }
  Start-Sleep -Seconds 3
}

Write-Host "2/5 Checking env.json..." -ForegroundColor Cyan
if (-not (Test-Path "env.json")) {
  Copy-Item "env.example.json" "env.json"
  Write-Host "Created env.json from env.example.json — update JWT_SECRET before production use." -ForegroundColor Yellow
}

Write-Host "3/5 Creating table and seeding demo data..." -ForegroundColor Cyan
npm run create-table
npm run seed

Write-Host "4/5 Building AWS SAM Lambdas with esbuild..." -ForegroundColor Cyan
sam build

Write-Host "5/5 Starting SAM Local API on http://127.0.0.1:3000 ..." -ForegroundColor Green
$leftover = @(docker ps -q --filter "ancestor=public.ecr.aws/lambda/nodejs:20-rapid-x86_64") | Where-Object { $_ }
foreach ($cid in $leftover) {
  docker rm -f $cid | Out-Null
}
Write-Host "Removed $($leftover.Count) leftover Lambda container(s)." -ForegroundColor Cyan
Write-Host "In a second PowerShell terminal, start the Vite frontend:" -ForegroundColor Yellow
Write-Host "  cd frontend; npm run dev" -ForegroundColor Yellow
sam local start-api --env-vars env.json --warm-containers EAGER --port 3000
