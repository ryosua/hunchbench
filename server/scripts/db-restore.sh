#!/bin/bash
set -euo pipefail

if [ "$#" -ne 1 ]; then
  echo "Usage: yarn db:restore <path-to-backup>"
  exit 1
fi

BACKUP_PATH="$1"

if [ ! -f "$BACKUP_PATH" ]; then
  echo "Backup file not found: $BACKUP_PATH"
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

if [ ! -f .env ]; then
  echo "Missing .env file in server directory"
  exit 1
fi

set -a
source .env
set +a

DB_USER="${DB_USER:-postgres}"
DB_PASSWORD="${DB_PASSWORD:-}"
DATABASE_URL_VALUE="${DATABASE_URL:-}"
DB_NAME="${DB_NAME:-}"

if [ -z "$DB_PASSWORD" ]; then
  echo "DB_PASSWORD is required"
  exit 1
fi

if [ -z "$DB_NAME" ] && [ -n "$DATABASE_URL_VALUE" ]; then
  DB_NAME="$(node -e "const url=new URL(process.env.DATABASE_URL);const name=url.pathname.slice(1).split('?')[0];console.log(name||'postgres');" 2>/dev/null || true)"
fi

if [ -z "$DB_NAME" ]; then
  DB_NAME="postgres"
fi

docker compose up -d db
CONTAINER="$(docker compose ps -q db)"

if [ -z "$CONTAINER" ]; then
  echo "Database container is not running"
  exit 1
fi

attempt=1
until docker exec "$CONTAINER" pg_isready -h localhost -p 5432 -U "$DB_USER" -q; do
  if [ $attempt -ge 30 ]; then
    echo "Database is not ready"
    exit 1
  fi
  sleep 2
  attempt=$((attempt + 1))
done

NAME_ONLY="$(basename "$BACKUP_PATH")"
CONTAINER_PATH="/tmp/$NAME_ONLY"

docker cp "$BACKUP_PATH" "$CONTAINER:$CONTAINER_PATH"
docker exec --env PGPASSWORD="$DB_PASSWORD" "$CONTAINER" dropdb --if-exists --username="$DB_USER" "$DB_NAME"
docker exec --env PGPASSWORD="$DB_PASSWORD" "$CONTAINER" createdb --username="$DB_USER" "$DB_NAME"
docker exec --env PGPASSWORD="$DB_PASSWORD" "$CONTAINER" pg_restore --clean --if-exists --no-owner --no-privileges --username="$DB_USER" --dbname="$DB_NAME" "$CONTAINER_PATH"
docker exec "$CONTAINER" rm -f "$CONTAINER_PATH"

echo "Database restored from $BACKUP_PATH"
