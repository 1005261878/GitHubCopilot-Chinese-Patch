@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Starting GitHub Copilot Chinese patch...
node "%~dp0start-zh.mjs"
pause
