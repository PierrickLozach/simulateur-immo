#!/bin/sh
set -e

cd /app/backend

# Run migrations
echo "Running database migrations..."
npx prisma migrate deploy || echo "Migration failed or already applied"

# Start the backend
echo "Starting backend server..."
npm run dev &

# Wait for backend to start
sleep 5

# Start serving frontend (using a simple static server)
cd /app/frontend
echo "Starting frontend server..."
npx serve -s dist -l 3000
