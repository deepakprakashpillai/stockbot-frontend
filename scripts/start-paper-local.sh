#!/usr/bin/env bash
set -euo pipefail
frontend_dir="$(cd "$(dirname "$0")/.." && pwd)"
backend_dir="$(cd "$frontend_dir/../stockBOT-backend" && pwd)"
export MODEL2_ENABLED=true AUTHENTICATION_REQUIRED=true
export LIVE_DATA_ENABLED=true LIVE_TRIALS_ENABLED=true LIVE_PAPER_ENABLED=true
cd "$backend_dir"
# Use the existing Compose volumes when the configured local services are down.
missing_services=()
if ! .venv/bin/python -c 'import socket; s=socket.create_connection(("127.0.0.1", 5432), 2); s.close()' 2>/dev/null; then
  missing_services+=(postgres)
fi
if ! .venv/bin/python -c 'import socket; s=socket.create_connection(("127.0.0.1", 6379), 2); s.close()' 2>/dev/null; then
  missing_services+=(redis)
fi
if ((${#missing_services[@]})); then
  if ! .venv/bin/python -c 'from app.core.config import get_settings; from urllib.parse import urlsplit; s=get_settings(); d=urlsplit(str(s.database_url)); r=urlsplit(str(s.celery_broker_url)); q=urlsplit(str(s.realtime_redis_url)); assert d.hostname in ("localhost", "127.0.0.1") and d.port == 5432 and d.username == "stockbot" and d.password == "stockbot" and d.path == "/stockbot" and all(x.hostname in ("localhost", "127.0.0.1") and (x.port or 6379) == 6379 for x in (r,q))' 2>/dev/null; then
    echo "The configured database or Redis does not match the local Compose defaults. Start the configured services before running this script."
    exit 1
  fi
  echo "Starting missing services: ${missing_services[*]}"
  echo "Docker Desktop must be running. Existing Compose data volumes will be reused."
  docker compose -f "$backend_dir/compose.yaml" -f "$frontend_dir/scripts/paper-local-services.yaml" up -d --wait "${missing_services[@]}"
fi
echo "Applying backend migrations..."
.venv/bin/alembic upgrade head
pids=()
cleanup() { if ((${#pids[@]})); then kill "${pids[@]}" 2>/dev/null || true; fi; }
trap cleanup EXIT INT TERM
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 & pids+=("$!")
.venv/bin/python -m app.cli.supervise_live_runtime & pids+=("$!")
cd "$frontend_dir"
pnpm dev --host localhost --port 5173 --strictPort & pids+=("$!")
echo "Open http://localhost:5173/paper and sign in. Press Ctrl+C to stop the local processes."
while true; do
  for pid in "${pids[@]}"; do
    if ! kill -0 "$pid" 2>/dev/null; then
      echo "A local process stopped. See the output above for details."
      exit 1
    fi
  done
  sleep 2
done
