#!/bin/sh
set -eu

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  attempt=1
  until alembic upgrade head; do
    if [ "$attempt" -ge 10 ]; then
      echo "Migrations failed after $attempt attempts" >&2
      exit 1
    fi
    echo "Migration attempt $attempt failed, retrying in 3 s..." >&2
    attempt=$((attempt + 1))
    sleep 3
  done
fi

exec "$@"