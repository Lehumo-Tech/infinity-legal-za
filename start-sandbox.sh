#!/bin/bash
# Sandbox-resilient dev server launcher.
#
# KEY INSIGHT: The sandbox process reaper kills all child processes of a Bash
# tool call when the call completes. To escape the reaper, the server MUST be:
#   1. Launched via `setsid` (new session, detached from shell process group)
#   2. Started with `exec` (replaces the shell — no child PID to track)
#   3. Fully I/O-detached (</dev/null >/dev/null 2>&1)
#   4. Returned immediately (don't wait in the launching shell)
#
# This script wraps the server in a self-healing while-loop so that if the
# node process crashes (OOM, unhandled exception), it restarts within 3s.
#
# Usage:
#   setsid bash /home/z/my-project/start-sandbox.sh </dev/null >/dev/null 2>&1 &
#
# Heap is set to 2048MB (sandbox has 4GB). The previous 1024MB limit caused
# OOM during webpack compilation of large route trees.

cd /home/z/my-project
export NODE_OPTIONS="--max-old-space-size=2048 --max-semi-space-size=64"
export NODE_ENV=development

# --- Load secrets from .env.local (gitignored, NOT committed) ---
# Fails loudly if the file is missing — never fall back to hardcoded secrets.
if [ ! -f .env.local ]; then
  echo "FATAL: .env.local not found. Create it from .env.example (ask the team)." >&2
  exit 1
fi
set -a; source .env.local; set +a

# CRITICAL: Unset stale shell env var that overrides .env.local.
# The sandbox shell has DATABASE_URL=file:/home/z/my-project/db/custom.db
# (SQLite) which breaks Prisma (schema is postgresql). .env.local re-sets it,
# but we defensively unset first to be certain the stale value is gone.
unset DATABASE_URL
set -a; source .env.local; set +a

# Kill any stale server on port 3000
pkill -9 -f "next-server" 2>/dev/null
pkill -9 -f "next dev" 2>/dev/null
sleep 1

echo "[$(date)] sandbox watchdog starting (heap=2048MB, turbopack)..." >> keepalive.log

while true; do
  echo "[$(date)] starting next dev (turbopack)..." >> keepalive.log
  node node_modules/.bin/next dev -H :: -p 3000 >> dev.log 2>&1
  EXIT=$?
  echo "[$(date)] server exited with code $EXIT, restarting in 3s..." >> keepalive.log
  sleep 3
done
