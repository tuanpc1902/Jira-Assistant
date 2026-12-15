@echo off
setlocal
set "JIRA_ASSISTANT_ENTRY=%~dp0server\index.ts"
powershell.exe -NoProfile -Command "$entry = [regex]::Escape($env:JIRA_ASSISTANT_ENTRY); $nodes = Get-CimInstance Win32_Process -Filter 'Name = ''node.exe''' | Where-Object { $_.CommandLine -match ('(?i)(?:^|\s)\x22?' + $entry + '\x22?(?: --open)?$') }; foreach ($app in $nodes) { Stop-Process -Id $app.ProcessId }"
endlocal
