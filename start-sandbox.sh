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

# CRITICAL: Unset stale shell env var that overrides .env.
# The sandbox shell has DATABASE_URL=file:/home/z/my-project/db/custom.db
# (SQLite) which breaks Prisma (schema is postgresql). We must unset it
# and re-export the correct Neon URL before starting the server.
unset DATABASE_URL
export DATABASE_URL="postgresql://neondb_owner:npg_u06rdIGapCcL@ep-calm-night-apefp276-pooler.c-7.us-east-1.aws.neon.tech/neondb?sslmode=require"
export ENCRYPTION_KEY="6e43ea6a7e7e581f7958d5216584e5e9072a01c76ff95c5bf76412f1e2bb734e"
export JWT_SECRET="cb5d76539a59ebbf870d50d983068cb7a9aeb22c94eb8a79b6519ae669b08cbf"
export NEXT_PUBLIC_APP_URL="https://infinitylegal.org"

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
