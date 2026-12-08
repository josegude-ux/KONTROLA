#!/usr/bin/env bash
set -euo pipefail
DB="${1:-kontrola_test}"
SCHEMA="visura15_coord_ci"
PSQL=(psql -X -qAt -v ON_ERROR_STOP=1 -d "$DB")
"${PSQL[@]}" -c "DROP SCHEMA IF EXISTS $SCHEMA CASCADE; CREATE SCHEMA $SCHEMA;"
cleanup(){ "${PSQL[@]}" -c "DROP SCHEMA IF EXISTS $SCHEMA CASCADE;" >/dev/null; }
trap cleanup EXIT
"${PSQL[@]}" <<SQL
CREATE TABLE $SCHEMA.preparations (id integer PRIMARY KEY,state text NOT NULL,version integer NOT NULL);
CREATE TABLE $SCHEMA.events (event_id uuid PRIMARY KEY,preparation_id integer NOT NULL,resulting_version integer NOT NULL);
INSERT INTO $SCHEMA.preparations VALUES (1,'EN_CURSO',1);
SQL
(
"${PSQL[@]}" <<SQL
BEGIN;
WITH changed AS (
 UPDATE $SCHEMA.preparations SET state='FINALIZADA',version=version+1
 WHERE id=1 AND state='EN_CURSO' AND version=1 RETURNING id,version
)
INSERT INTO $SCHEMA.events(event_id,preparation_id,resulting_version)
SELECT 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',id,version FROM changed;
SELECT pg_sleep(2);
COMMIT;
SQL
) >/tmp/v15-coord-session-a.log 2>&1 &
pid_a=$!
sleep 0.2
(
"${PSQL[@]}" <<SQL
BEGIN;
WITH changed AS (
 UPDATE $SCHEMA.preparations SET state='FINALIZADA',version=version+1
 WHERE id=1 AND state='EN_CURSO' AND version=1 RETURNING id,version
)
INSERT INTO $SCHEMA.events(event_id,preparation_id,resulting_version)
SELECT 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',id,version FROM changed;
COMMIT;
SQL
) >/tmp/v15-coord-session-b.log 2>&1 &
pid_b=$!
wait "$pid_a"
wait "$pid_b"
state=$("${PSQL[@]}" -c "SELECT state || ':' || version FROM $SCHEMA.preparations WHERE id=1")
events=$("${PSQL[@]}" -c "SELECT count(*) FROM $SCHEMA.events")
[[ "$state" == "FINALIZADA:2" ]]
[[ "$events" == "1" ]]
echo "VISURA15_COORDINATOR_CONCURRENCY_OK sessions=2 winner_events=$events final=$state"
