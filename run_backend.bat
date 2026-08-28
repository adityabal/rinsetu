@echo off
REM Starts the RinSetu backend on http://localhost:8000
cd /d "%~dp0backend"
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
pause
