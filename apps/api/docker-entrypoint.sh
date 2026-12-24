#!/bin/sh
set -eu

if [ -z "${DATABASE_URL:-}" ] && [ -z "${DATABASE_URL_UNPOOLED:-}" ]; then
  echo "DATABASE_URL or DATABASE_URL_UNPOOLED must be set" >&2
  exit 1
fi

# Direct Neon URL is preferred; prisma.config.ts falls back to DATABASE_URL.
./node_modules/.bin/prisma migrate deploy
exec node dist/main.js
