#!/usr/bin/env sh
set -eu

mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache

if [ -z "${APP_KEY:-}" ]; then
  echo "APP_KEY is missing in environment variables." >&2
  exit 1
fi

php artisan config:clear
php artisan route:clear

attempt=0
until php artisan migrate --force; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 20 ]; then
    echo "Database migration failed after $attempt attempts." >&2
    exit 1
  fi
  echo "Waiting for MySQL connection before migration ($attempt/20)..."
  sleep 2
done

php artisan db:seed --force

export PHP_CLI_SERVER_WORKERS="${PHP_CLI_SERVER_WORKERS:-8}"
exec php artisan serve --no-reload --host=0.0.0.0 --port="${PORT:-8000}"
