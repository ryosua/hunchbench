#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
OUT="$HERE/out"
DB_CONTAINER=hunchbench-demo-db
DB_PORT="${DB_PORT:-55432}"
export API_PORT="${API_PORT:-4100}"
export WEB_PORT="${WEB_PORT:-5287}"
export DATABASE_URL="postgresql://postgres:demo@localhost:$DB_PORT/postgres?schema=public"

NEW_VOICE=false
for arg in "$@"; do
  case "$arg" in
    --new-voice) NEW_VOICE=true ;;
    *) echo "Unknown option: $arg" >&2; exit 1 ;;
  esac
done

SERVER_PID=""
WEB_PID=""
cleanup() {
  for pid in $SERVER_PID $WEB_PID; do
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  done
  docker rm -f "$DB_CONTAINER" >/dev/null 2>&1 || true
}
trap cleanup EXIT

wait_for() {
  for _ in $(seq 1 90); do
    if eval "$1" >/dev/null 2>&1; then return 0; fi
    sleep 1
  done
  echo "Timed out waiting for: $2" >&2
  exit 1
}

mkdir -p "$OUT"
echo "==> Installing demo tooling"
(cd "$HERE" && yarn install --frozen-lockfile --silent && yarn -s playwright install chromium chromium-headless-shell)

if $NEW_VOICE || [ ! -f "$OUT/voice/durations.json" ]; then
  echo "==> Generating narration with ElevenLabs"
  node "$HERE/voice.mjs"
fi

echo "==> Starting a throwaway Postgres on port $DB_PORT"
docker rm -f "$DB_CONTAINER" >/dev/null 2>&1 || true
docker run -d --name "$DB_CONTAINER" -e POSTGRES_PASSWORD=demo -p "$DB_PORT:5432" postgres:15 >/dev/null
wait_for "docker exec $DB_CONTAINER pg_isready -U postgres" "Postgres"
sleep 2

echo "==> Migrating and seeding"
(
  cd "$ROOT/server"
  npx prisma migrate deploy >/dev/null 2>&1
  npx prisma generate >/dev/null 2>&1
  yarn -s build:seed >/dev/null
  node dist/prisma/seed.cjs >/dev/null
)

echo "==> Starting the API on $API_PORT and the web app on $WEB_PORT"
(
  cd "$ROOT/server"
  PORT="$API_PORT" CREDENTIALS_ENCRYPTION_KEY="$(openssl rand -base64 32)" \
    exec node --import "$HERE/fake-sender.mjs" --loader ts-node/esm src/index.ts
) >"$OUT/server.log" 2>&1 &
SERVER_PID=$!
(
  cd "$ROOT"
  VITE_API_URL="http://localhost:$API_PORT/" exec "$ROOT/node_modules/.bin/vite" --port "$WEB_PORT" --strictPort
) >"$OUT/web.log" 2>&1 &
WEB_PID=$!
wait_for "grep -q 'Server ready' '$OUT/server.log'" "the API (see out/server.log)"
wait_for "curl -sf http://localhost:$WEB_PORT" "the web app (see out/web.log)"

echo "==> Creating the demo idea"
node "$HERE/seed-demo.mjs" >/dev/null

echo "==> Rendering the thumbnail"
node "$HERE/thumbnail.mjs"

echo "==> Recording the walkthrough"
node "$HERE/record.mjs"

echo "==> Rendering the video"
node "$HERE/render.mjs"
