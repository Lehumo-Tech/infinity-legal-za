#!/bin/bash
cd /home/z/my-project

# --- Load secrets from .env.local (gitignored, NOT committed) ---
if [ ! -f .env.local ]; then
  echo "FATAL: .env.local not found. Create it from .env.example." >&2
  exit 1
fi
set -a; source .env.local; set +a

while true; do
  NODE_OPTIONS="--max-old-space-size=512" node node_modules/.bin/next dev -p 3000
  echo "[$(date)] Server crashed, restarting in 3s..." >> /home/z/my-project/crash.log
  sleep 3
done
