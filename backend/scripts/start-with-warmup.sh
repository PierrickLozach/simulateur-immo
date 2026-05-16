#!/bin/sh
set -e

cd /app && npm install
cd /app/backend && npm install
npx prisma generate
npx prisma db push

# Lancer warmup en arrière-plan (inclut pré-connexion DB)
(
  sleep 45
  echo '[WARMUP] Starting...'
  
  # Warmup HTTP endpoints
  curl -s http://localhost:3008/api/v1/health > /dev/null && echo '[WARMUP] health OK'
  curl -s http://localhost:3008/api/v1/public/config > /dev/null && echo '[WARMUP] config OK'
  
  # Warmup auth handler (pré-connecte aussi Prisma)
  curl -s -X POST http://localhost:3008/api/v1/auth/login     -H 'Content-Type: application/json'     -d '{"email":"warmup@test.com","password":"x"}' > /dev/null 2>&1
  echo '[WARMUP] auth handler loaded + DB connected'
  
  echo '[WARMUP] Complete!'
) &
WARMUP_PID=$!

# Lancer le serveur
npm run dev &
SERVER_PID=$!

wait $SERVER_PID
