#!/bin/sh
set -eu

if [ -n "${D1_DUMP_PATH:-}" ] && [ -f "${D1_DUMP_PATH}" ]; then
	node scripts/import-d1-dump.mjs
fi

node scripts/migrate-node-db.mjs

exec node build
