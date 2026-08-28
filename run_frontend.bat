@echo off
REM Starts the RinSetu frontend on http://localhost:5173
cd /d "%~dp0frontend"
call npm install
call npm run dev
pause
