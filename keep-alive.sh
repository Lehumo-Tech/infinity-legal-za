#!/bin/bash
cd /home/z/my-project

# --- Load secrets from .env.local (gitignored, NOT committed) ---
if [ ! -f .env.local ]; then
  echo "FATAL: .env.local not found. Create it from .env.example." >&2
  exit 1
fi
set -a; source .env.local; set +a

LOG=/home/z/my-project/dev.log

while true; do
  echo "[keep-alive] Starting at $(date)" >> "$LOG"
  node node_modules/.bin/next dev -p 3000 --webpack >> "$LOG" 2>&1
  echo "[keep-alive] Exited at $(date)" >> "$LOG"
  sleep 3
done
