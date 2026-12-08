#!/bin/bash
set -euo pipefail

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

mkdir -p backups
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_NAME="hunchbench-backup-$STAMP.dump"
CONTAINER_PATH="/tmp/$BACKUP_NAME"

docker exec --env PGPASSWORD="$DB_PASSWORD" "$CONTAINER" pg_dump --clean --if-exists --create --format=custom --no-owner --no-privileges --username="$DB_USER" --dbname="$DB_NAME" --file="$CONTAINER_PATH"
docker cp "$CONTAINER:$CONTAINER_PATH" "backups/$BACKUP_NAME"
docker exec "$CONTAINER" rm -f "$CONTAINER_PATH"

echo "Backup created at backups/$BACKUP_NAME"
