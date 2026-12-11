#!/bin/sh
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v app_pw="$URS_APP_DB_PASSWORD" <<'EOSQL'
ALTER ROLE urs_app WITH LOGIN PASSWORD :'app_pw';
EOSQL
