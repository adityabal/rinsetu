#!/usr/bin/env bash
# Starts the RinSetu backend on http://localhost:8000
set -e
cd "$(dirname "$0")/backend"
python3 -m pip install -r requirements.txt
python3 -m uvicorn main:app --reload --port 8000
