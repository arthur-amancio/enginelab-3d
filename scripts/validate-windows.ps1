$ErrorActionPreference = 'Stop'
$repo = (Get-Location).Path
$demo = $env:OFFLINE_DEMO_DIR
if (-not $demo -or $demo -notmatch ' ') { throw 'A pasta de teste precisa conter espacos.' }
if ((node -p 'process.platform') -ne 'win32') { throw 'Este teste exige Windows real.' }
$major = [int](node -p 'process.versions.node.split(".")[0]')
if ($major -lt 22) { throw 'Node.js 22+ necessario.' }
foreach ($file in @('Iniciar-EngineLab.bat','scripts/serve.mjs','dist/index.html','dist/models/engine.glb','LICENSE','licenses/model-CC-BY-4.0.txt','COMMIT.txt')) {
  if (-not (Test-Path (Join-Path $demo $file))) { throw "Arquivo ausente no ZIP: $file" }
}
if ((Get-Content (Join-Path $demo 'COMMIT.txt')).Trim() -ne $env:TESTED_COMMIT) { throw 'ZIP pertence a outro commit.' }
if ((Get-FileHash (Join-Path $demo 'dist/models/engine.glb') -Algorithm SHA256).Hash.ToLower() -ne '7a0a91513680116834f9c53f1ea88e26e44ae5ee8c082e91c47605889b23cc15') { throw 'Modelo original alterado.' }
if (Get-ChildItem $demo -Directory -Recurse -Filter 'node_modules') { throw 'O ZIP nao pode conter node_modules.' }
if (Test-Path (Join-Path $demo 'package.json')) { throw 'O runtime deve funcionar sem package.json.' }
$results = Join-Path $repo 'test-results/windows-offline'
New-Item -ItemType Directory -Force -Path $results | Out-Null
# Se o iniciador tentar instalar pacotes, o comando falha imediatamente.
$guards = Join-Path $env:RUNNER_TEMP 'EngineLab comandos bloqueados'
New-Item -ItemType Directory -Force -Path $guards | Out-Null
foreach ($command in @('npm.cmd','npx.cmd','yarn.cmd','pnpm.cmd')) { Set-Content (Join-Path $guards $command) "@echo Instalacao de pacotes proibida no runtime & exit /b 93" -Encoding ascii }
$originalPath = $env:PATH
$env:PORT = '3000'
$env:BASE_URL = 'http://localhost:3000'
$env:DEMO_RESULTS = $results
$process = $null
try {
  $env:PATH = "$guards;$originalPath"
  # Executa o .bat real a partir do ZIP extraido; cwd com espacos tambem exercita cd /d "%~dp0".
  $process = Start-Process -FilePath $env:ComSpec -ArgumentList '/d /c Iniciar-EngineLab.bat' -WorkingDirectory $demo -RedirectStandardOutput (Join-Path $results 'launcher.log') -RedirectStandardError (Join-Path $results 'launcher-error.log') -PassThru
  $env:PATH = $originalPath
  $ready = $false
  for ($attempt = 0; $attempt -lt 60; $attempt++) {
    try { $response = Invoke-WebRequest 'http://localhost:3000/' -UseBasicParsing; if ($response.StatusCode -eq 200) { $ready = $true; break } } catch { Start-Sleep -Milliseconds 500 }
  }
  if (-not $ready) { throw 'O iniciador .bat nao disponibilizou localhost:3000.' }
  node tests/demo.mjs
  if ($LASTEXITCODE -ne 0) { throw 'Falha na jornada de demo Windows.' }
  $env:PROFILE_RESULTS = Join-Path $results 'profiles'
  node tests/profiles-browser.mjs
  if ($LASTEXITCODE -ne 0) { throw 'Falha nos perfis de motor Windows.' }
  if (-not (Test-Path (Join-Path $demo 'audio-demonstracao/v12-60-aceleracao.wav'))) { throw 'Amostra V12 ausente no ZIP.' }
  if (Get-ChildItem $demo -Directory -Recurse -Filter 'node_modules') { throw 'Runtime criou node_modules.' }
  [ordered]@{ platform = 'Windows'; node = (node --version); folder = $demo; commit = $env:TESTED_COMMIT; launcher = 'Iniciar-EngineLab.bat'; npmInRuntime = $false; nodeModules = $false; originalModelSHA256 = (Get-FileHash (Join-Path $demo 'dist/models/engine.glb') -Algorithm SHA256).Hash.ToLower(); listeningTest = $false; result = 'passed' } | ConvertTo-Json | Set-Content (Join-Path $results 'launcher-validation.json') -Encoding utf8
} finally {
  $env:PATH = $originalPath
  if ($process -and -not $process.HasExited) { taskkill /PID $process.Id /T /F | Out-Null }
  Get-Content (Join-Path $results 'launcher.log') -ErrorAction SilentlyContinue
  Get-Content (Join-Path $results 'launcher-error.log') -ErrorAction SilentlyContinue
}
