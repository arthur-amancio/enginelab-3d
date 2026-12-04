@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js 22 LTS antes da feira e abra este arquivo novamente.
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  echo Build ausente. Execute npm ci e npm run build, com internet, uma vez.
  pause
  exit /b 1
)
echo Abra http://localhost:3000 no Chrome ou Edge.
echo Mantenha esta janela aberta durante a apresentacao.
node scripts\serve.mjs
pause
