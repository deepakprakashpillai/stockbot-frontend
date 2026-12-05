#!/usr/bin/env bash
set -euo pipefail
frontend_dir="$(cd "$(dirname "$0")/.." && pwd)"
backend_dir="$(cd "$frontend_dir/../stockBOT-backend" && pwd)"
cd "$backend_dir"
if ! docker info >/dev/null 2>&1; then echo "Open Docker Desktop and try again."; exit 1; fi
container="stockbot-ui-test-$(date +%Y%m%d%H%M%S)-$$"
pids=()
cleanup() {
  if ((${#pids[@]})); then kill "${pids[@]}" 2>/dev/null || true; fi
  docker stop "$container" >/dev/null 2>&1 || true
}
trap cleanup EXIT
trap 'exit 130' INT TERM
docker run -d --name "$container" -e POSTGRES_USER=stockbot_test -e POSTGRES_PASSWORD=stockbot_test_only -e POSTGRES_DB=stockbot_test -p 127.0.0.1::5432 postgres:17-alpine >/dev/null
ready=0
for attempt in {1..60}; do
  if docker exec "$container" pg_isready -U stockbot_test -d stockbot_test >/dev/null 2>&1; then ready=1; break; fi
  sleep 1
done
if [[ "$ready" != 1 ]]; then echo "Test PostgreSQL did not start."; exit 1; fi
binding="$(docker port "$container" 5432/tcp)"
if [[ ! "$binding" =~ ^127\.0\.0\.1:([0-9]+)$ ]]; then echo "Invalid test port binding"; exit 1; fi
export STOCKBOT_TEST_DATABASE_URL="postgresql+psycopg://stockbot_test:stockbot_test_only@127.0.0.1:${BASH_REMATCH[1]}/stockbot_test"
export DATABASE_URL="$STOCKBOT_TEST_DATABASE_URL" STOCKBOT_ENV=test MODEL2_ENABLED=true
export LIVE_DATA_ENABLED=false LIVE_TRIALS_ENABLED=false LIVE_PAPER_ENABLED=false
.venv/bin/alembic upgrade head
.venv/bin/uvicorn scripts.serve_model2_ui_test:app --host 127.0.0.1 --port 8001 & pids+=("$!")
cd "$frontend_dir"
VITE_UI_TEST=1 VITE_API_BASE_URL=http://127.0.0.1:8001 VITE_WEBSOCKET_URL=ws://127.0.0.1:8001/api/v1/ws pnpm dev --host 127.0.0.1 --port 5174 --strictPort & pids+=("$!")
echo "Open http://127.0.0.1:5174/paper — controlled-price tests only. Use your existing local access key."
echo "The normal app can stay running. Ctrl+C stops this test stack."
while true; do
  for pid in "${pids[@]}"; do
    if ! kill -0 "$pid" 2>/dev/null; then echo "A test process stopped. See the error above."; exit 1; fi
  done
  sleep 2
done
