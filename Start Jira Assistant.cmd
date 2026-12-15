@echo off
setlocal
cd /d "%~dp0"
if not exist "node_modules\react\package.json" (
  call npm.cmd ci
  if errorlevel 1 goto failed
)
if not exist "dist\index.html" (
  call npm.cmd run build
  if errorlevel 1 goto failed
)
echo Open http://127.0.0.1:4317 in your browser.
echo Keep this window open. Press Ctrl+C to stop Jira Assistant.
node "%~dp0server\index.ts" --open
if errorlevel 1 goto failed
exit /b 0
:failed
echo If port 4317 is in use, check whether Jira Assistant is already open.
pause
exit /b 1
