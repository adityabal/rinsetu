#!/usr/bin/env bash
# Starts the RinSetu frontend on http://localhost:5173
set -e
cd "$(dirname "$0")/frontend"
npm install
npm run dev
