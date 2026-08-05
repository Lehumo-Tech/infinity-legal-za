#!/bin/bash
# Daemon wrapper for Next.js dev server with proper logging.
# Started via start-stop-daemon --background for true process detachment.

cd /home/z/my-project

# --- Load secrets from .env.local (gitignored, NOT committed) ---
if [ ! -f .env.local ]; then
  echo "FATAL: .env.local not found. Create it from .env.example." >&2
  exit 1
fi
set -a; source .env.local; set +a

export NODE_OPTIONS="--max-old-space-size=2048"
export NODE_ENV=development

# Self-healing loop: if next dev crashes, restart within 3s
while true; do
  echo "[$(date)] Starting next dev (Neon Postgres, heap=2048MB)..." >> /home/z/my-project/dev.log
  node node_modules/.bin/next dev -p 3000 >> /home/z/my-project/dev.log 2>&1
  EXIT=$?
  echo "[$(date)] next dev exited (code $EXIT), restarting in 3s..." >> /home/z/my-project/dev.log
  sleep 3
done
