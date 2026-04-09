#!/bin/sh
set -eu

if [ -n "${D1_DUMP_PATH:-}" ] && [ -f "${D1_DUMP_PATH}" ]; then
	node scripts/import-d1-dump.mjs
fi

if [ "${SKIP_DB_MIGRATIONS:-0}" != "1" ]; then
	node scripts/migrate-node-db.mjs
fi

exec node build
