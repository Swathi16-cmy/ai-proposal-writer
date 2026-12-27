#!/usr/bin/env bash
# Convenience script: sets up and runs the backend (no Docker).
# Usage: ./start-backend.sh
set -e
cd "$(dirname "$0")/backend"

if [ ! -d ".venv" ]; then
  echo "Creating virtual environment..."
  python3 -m venv .venv
fi

source .venv/bin/activate
pip install -q -r requirements.txt

if [ ! -f ".env" ]; then
  echo "Creating .env from .env.example — edit it with your DATABASE_URL / SECRET_KEY / ANTHROPIC_API_KEY before running again if needed."
  cp .env.example .env
fi

echo "Starting FastAPI on http://localhost:8000 (docs at /docs)"
uvicorn app.main:app --reload --port 8000
