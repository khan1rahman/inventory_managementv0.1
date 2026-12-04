#!/usr/bin/env bash
set -euo pipefail

cd "$(cd "$(dirname "$0")" && pwd)"

BACKEND_PORT="${1:-8000}"
FRONTEND_PORT="${2:-3000}"

echo "============================================================================"
echo "ElectroStock OS - Linux / macOS / Raspberry Pi Quickstart"
echo "Backend Port: $BACKEND_PORT   |   Frontend Port: $FRONTEND_PORT"
echo "============================================================================"

command -v python3 >/dev/null 2>&1 || { echo "[ERROR] python3 is required."; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "[ERROR] Node.js / npm is required."; exit 1; }

if [ ! -x ".venv/bin/python" ]; then
  echo "[1/5] Creating Python virtual environment..."
  python3 -m venv .venv
else
  echo "[1/5] Python .venv already exists."
fi

if ! ".venv/bin/python" -c "import fastapi, uvicorn, httpx" >/dev/null 2>&1; then
  echo "[2/5] Installing Python backend dependencies..."
  ".venv/bin/python" -m pip install -r requirements.txt
else
  echo "[2/5] Python backend dependencies already installed."
fi

echo "[3/5] Initializing and verifying SQLite database..."
".venv/bin/python" scripts/verify_database.py

if [ -f "1.xlsx" ]; then
  if ! ".venv/bin/python" -c "import sqlite3; c=sqlite3.connect('data/inventory_manager.db'); n=c.execute('SELECT COUNT(*) FROM materials').fetchone()[0]; c.close(); raise SystemExit(0 if n > 0 else 1)"; then
    echo "      Seeding initial materials from 1.xlsx..."
    ".venv/bin/python" scripts/seed_materials.py
  fi
fi

if [ ! -d "frontend/node_modules" ]; then
  echo "[4/5] Installing Next.js frontend dependencies..."
  npm --prefix frontend install
else
  echo "[4/5] Frontend node_modules already installed."
fi

if [ ! -d "frontend/.next" ]; then
  echo "[5/5] Building Next.js production UI..."
  npm --prefix frontend run build
else
  echo "[5/5] Next.js production build already exists."
fi

BACK_PID=""
FRONT_PID=""
cleanup() {
  echo ""
  echo "Stopping ElectroStock servers..."
  [ -n "$FRONT_PID" ] && kill "$FRONT_PID" 2>/dev/null || true
  [ -n "$BACK_PID" ] && kill "$BACK_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

CORS_ORIGINS="http://127.0.0.1:${FRONTEND_PORT},http://localhost:${FRONTEND_PORT}" \
  ".venv/bin/python" -m uvicorn backend.app.main:app --host 0.0.0.0 --port "$BACKEND_PORT" &
BACK_PID=$!

BACKEND_ORIGIN="http://127.0.0.1:${BACKEND_PORT}" \
  npm --prefix frontend run start -- --port "$FRONTEND_PORT" &
FRONT_PID=$!

echo ""
echo "Servers starting (Press Ctrl+C to stop both):"
echo "  Web App    : http://127.0.0.1:${FRONTEND_PORT}"
echo "  Swagger UI : http://127.0.0.1:${BACKEND_PORT}/docs"
echo "  Default Admin Login: admin / admin123"
echo ""

wait "$BACK_PID" "$FRONT_PID"
