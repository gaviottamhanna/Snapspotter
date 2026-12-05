#!/usr/bin/env bash
# Makes a full copy of the database (all tables and data) in backups/db-YYYY-MM-DD.dump.
# Needs PostgreSQL's pg_dump (Mac: `brew install libpq`, then follow its note to add it to PATH)
# and SUPABASE_DB_URL in .env: Supabase → Project Settings → Database → Connection string → URI
# (use the "Session pooler" one if your network has no IPv6), with your database password in it.
#
#   npm run backup:db
#
# Restore: see BACKUPS.md.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -f .env ]; then set -a; . ./.env; set +a; fi
if [ -z "${SUPABASE_DB_URL:-}" ]; then
  echo "Set SUPABASE_DB_URL in .env first (see the top of this file)." >&2
  exit 1
fi
mkdir -p backups
out="backups/db-$(date +%Y-%m-%d).dump"
pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --no-privileges \
  --schema=public --schema=auth --schema=storage --file="$out"
echo "Saved $out ($(du -h "$out" | cut -f1)). Keep a copy somewhere else too (external disk or cloud drive)."
