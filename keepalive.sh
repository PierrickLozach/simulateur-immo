#!/bin/bash
# Keepalive script for simulateur-rendement-locatif

BACKEND_URL="http://localhost:3001/api/v1/public/config"
BACKEND_LAMBDA_PORT=3002
FRONTEND_URL="http://localhost:3000"
PROJECT_DIR="$HOME/.openclaw/workspace/simulateur-rendement-locatif"
LOG_FILE="/tmp/simulateur-keepalive.log"

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >> "$LOG_FILE"
}

# Check backend
if ! curl -s "$BACKEND_URL" > /dev/null 2>&1; then
  log "Backend down - restarting..."
  cd "$PROJECT_DIR"
  fuser -k 3001/tcp 3002/tcp 2>/dev/null
  nohup npm run dev:backend >> /tmp/backend.log 2>&1 &
  sleep 5
  log "Backend restarted"
fi

# Check frontend
if ! curl -s "$FRONTEND_URL" > /dev/null 2>&1; then
  log "Frontend down - restarting..."
  cd "$PROJECT_DIR"
  fuser -k 3000/tcp 2>/dev/null
  nohup npm run dev:frontend >> /tmp/frontend.log 2>&1 &
  sleep 10
  log "Frontend restarted"
fi
