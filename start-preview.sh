#!/bin/bash
# Dev server launcher that fixes the stale shell DATABASE_URL env var
# and runs the server in the foreground (survives sandbox reaper).
cd /home/z/my-project

# CRITICAL: Unset stale shell env var that overrides .env
# The sandbox shell has DATABASE_URL=file:/home/z/my-project/db/custom.db
# which breaks Prisma (schema is postgresql but URL says sqlite)
unset DATABASE_URL
export DATABASE_URL="postgresql://neondb_owner:npg_u06rdIGapCcL@ep-calm-night-apefp276-pooler.c-7.us-east-1.aws.neon.tech/neondb?sslmode=require"

# Also export other critical env vars from .env (in case shell has stale ones)
unset ENCRYPTION_KEY JWT_SECRET NEXT_PUBLIC_APP_URL
export ENCRYPTION_KEY="6e43ea6a7e7e581f7958d5216584e5e9072a01c76ff95c5bf76412f1e2bb734e"
export JWT_SECRET="cb5d76539a59ebbf870d50d983068cb7a9aeb22c94eb8a79b6519ae669b08cbf"
export NEXT_PUBLIC_APP_URL="https://infinitylegal.org"

# Kill any stale server
pkill -9 -f "next-server" 2>/dev/null
pkill -9 -f "next dev" 2>/dev/null
sleep 1

# Start server in foreground (Turbopack, IPv6 for Caddy gateway)
exec bun run next dev -H :: -p 3000
