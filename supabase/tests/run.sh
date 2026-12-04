#!/usr/bin/env bash
# Runs the migrations and rules_test.sql on a throwaway local Postgres database.
# Usage: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
psql -q -c 'drop database if exists snapspotter_test' -c 'create database snapspotter_test'
{
  cat tests/supabase_stubs.sql
  for f in migrations/*.sql; do sed -e 's/^create extension if not exists pg_cron;//' -e 's/^create extension if not exists pg_net;//' "$f"; done
  cat tests/rules_test.sql
} | psql -q -v ON_ERROR_STOP=1 -d snapspotter_test 2>&1 | grep -E 'ok:|PASSED|ERROR|FAILED|expected' || true
