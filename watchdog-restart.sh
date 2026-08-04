#!/bin/bash
# Simple, robust dev-server watchdog for the Z.ai sandbox.
# Checks if port 3000 is serving; if not, starts the server with nohup.
# Designed to run via cron every 1-2 minutes.

cd /home/z/my-project

# Check if server is responding
CODE=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 http://127.0.0.1:3000/ 2>/dev/null)

if [ "$CODE" = "200" ] || [ "$CODE" = "307" ]; then
  echo "[$(date)] server healthy (HTTP $CODE)" >> keepalive.log
  exit 0
fi

# Server is down — kill any stale processes and restart
echo "[$(date)] server down (HTTP $CODE), restarting..." >> keepalive.log
pkill -9 -f "next-server" 2>/dev/null
pkill -9 -f "next dev" 2>/dev/null
sleep 2

# Start with nohup + bun (Turbopack) + IPv6 binding (Caddy proxies to localhost→::1)
nohup bun run next dev -H :: -p 3000 >> dev.log 2>&1 &
echo "[$(date)] server restarted (PID $!)" >> keepalive.log
