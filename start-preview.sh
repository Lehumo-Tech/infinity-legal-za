#!/bin/bash
# Dev server launcher that fixes the stale shell DATABASE_URL env var
# and runs the server in the foreground (survives sandbox reaper).
cd /home/z/my-project

# CRITICAL: Unset stale shell env vars that override .env.local.
# The sandbox shell has DATABASE_URL=file:/home/z/my-project/db/custom.db
# (SQLite) which breaks Prisma (schema is postgresql). We unset, then load
# the correct values from .env.local.
unset DATABASE_URL ENCRYPTION_KEY JWT_SECRET NEXT_PUBLIC_APP_URL

# --- Load secrets from .env.local (gitignored, NOT committed) ---
if [ ! -f .env.local ]; then
  echo "FATAL: .env.local not found. Create it from .env.example." >&2
  exit 1
fi
set -a; source .env.local; set +a

# Kill any stale server
pkill -9 -f "next-server" 2>/dev/null
pkill -9 -f "next dev" 2>/dev/null
sleep 1

# Start server in foreground (Turbopack, IPv6 for Caddy gateway)
exec bun run next dev -H :: -p 3000
