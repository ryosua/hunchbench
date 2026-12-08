#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
OUT="$HERE/out"
DATA_DIR="$OUT/data"
export API_PORT="${API_PORT:-4100}"
export WEB_PORT="${WEB_PORT:-5287}"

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

echo "==> Starting with a throwaway database in out/data"
rm -rf "$DATA_DIR"
mkdir -p "$DATA_DIR"
(cd "$ROOT/server" && yarn -s prisma:generate >/dev/null)

echo "==> Starting the API on $API_PORT and the web app on $WEB_PORT"
(
  cd "$ROOT/server"
  PORT="$API_PORT" HUNCHBENCH_DB="$DATA_DIR/hunchbench.db" \
    exec node --import "$HERE/fake-sender.mjs" --loader ts-node/esm src/index.ts
) >"$OUT/server.log" 2>&1 &
SERVER_PID=$!
(
  cd "$ROOT"
  HUNCHBENCH_API_ORIGIN="http://localhost:$API_PORT" exec "$ROOT/node_modules/.bin/vite" --port "$WEB_PORT" --strictPort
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
