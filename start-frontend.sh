#!/usr/bin/env bash
# Convenience script: sets up and runs the frontend (no Docker).
# Usage: ./start-frontend.sh
set -e
cd "$(dirname "$0")/frontend"

if [ ! -d "node_modules" ]; then
  echo "Installing frontend dependencies..."
  npm install
fi

if [ ! -f ".env" ]; then
  cp .env.example .env
fi

echo "Starting Vite dev server on http://localhost:5173"
npm run dev
