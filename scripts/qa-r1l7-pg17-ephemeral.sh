#!/usr/bin/env bash
# VISURA 15/16 R1/L7 — exclusivamente PostgreSQL 17 desechable y registros FICTICIOS.
set -Eeuo pipefail
if [[ ${VISURA_PG17_EPHEMERAL:-} != 'SOLO_FICTICIOS' || -z ${PG17_CONTAINER:-} ]]; then
 echo 'BLOQUEADO: autorización local y contenedor aislado no acreditados' >&2; exit 65
fi
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
# docker exec comunica exclusivamente con el contenedor efímero del job.
psql_lab(){ docker exec -i "$PG17_CONTAINER" psql -X -v ON_ERROR_STOP=1 -U postgres -d visura_r1l7_qa "$@"; }
version=$(psql_lab -Atc 'SHOW server_version_num')
[[ "$version" =~ ^17[0-9]{4}$ ]] || { echo "Servidor no es PostgreSQL 17: $version"; exit 66; }
echo "PG17_VERSION=$version"
psql_lab <<'SQL'
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
 SELECT NULLIF(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
GRANT USAGE ON SCHEMA auth TO authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
SQL
# El fichero NO EJECUTAR de repositorio solo se emplea porque esta orden ha autorizado
# explícitamente ejecutarlo en ESTA BD efímera. No apunta a ninguna instalación externa.
psql_lab < "$ROOT/sql-no-ejecutar/VISURA_15_16_RETORNO_R1L7_RLS_PROPUESTA_NO_EJECUTAR.sql" > "$TMP/schema.log" 2>&1 || { cat "$TMP/schema.log"; exit 67; }
echo 'PG17_SCHEMA_PASS'
psql_lab <<'SQL'
INSERT INTO visura_retorno_lab.membership(actor_id,warehouse,delivery_destination,role) VALUES
 ('11111111-1111-4111-8111-111111111111','COR_01_COR','CORUNA','recepcion'),
 ('22222222-2222-4222-8222-222222222222','COR_01_COR','FERROL','recepcion'),
 ('33333333-3333-4333-8333-333333333333','COR_02_NAR','FERROL','administracion'),
 ('44444444-4444-4444-8444-444444444444','COR_01_COR','CORUNA','consulta');
INSERT INTO visura_retorno_lab.return_cases
(case_id,warehouse,delivery_destination,mixed_group_id,load_code,source_scope,original_document_sha256,original_document_ref,source_contract_version,original_snapshot,opened_by,opened_at)
VALUES
('10000000-0000-4000-8000-000000000001','COR_01_COR','CORUNA',NULL,'LP26-10001','POST_DELIVERY_RETURN',repeat('a',64),'SYNTHETIC-CORUNA','v2-origen-destino','{"ficticio":true}', '11111111-1111-4111-8111-111111111111',now()),
('10000000-0000-4000-8000-000000000002','COR_01_COR','FERROL','MIXED-LAB','LP26-10002','POST_DELIVERY_RETURN',repeat('b',64),'SYNTHETIC-MIX-A','v2-origen-destino','{"ficticio":true}', '22222222-2222-4222-8222-222222222222',now()),
('10000000-0000-4000-8000-000000000003','COR_02_NAR','FERROL','MIXED-LAB','LP26-10002','POST_DELIVERY_RETURN',repeat('c',64),'SYNTHETIC-MIX-B','v2-origen-destino','{"ficticio":true}', '33333333-3333-4333-8333-333333333333',now());
DO $$BEGIN
 IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='visura_retorno_lab' AND c.relname IN ('membership','return_cases','return_incidents','administrative_resolutions','events') AND c.relrowsecurity AND c.relforcerowsecurity) <> 5 THEN
  RAISE EXCEPTION 'No se activó FORCED RLS en cinco tablas';
 END IF;
 IF has_table_privilege('authenticated','visura_retorno_lab.return_cases','INSERT') THEN
  RAISE EXCEPTION 'Riesgo: INSERT cliente autenticado concedido';
 END IF;
 IF has_table_privilege('anon','visura_retorno_lab.return_cases','SELECT') THEN
  RAISE EXCEPTION 'Riesgo: SELECT anon concedido';
 END IF;
END$$;
SQL
echo 'PG17_SCHEMA_ACL_RLS_PASS'
# Cada sesión cambia auth.uid mock desde un GUC efímero, nunca tokens JWT reales.
for row in \
 '11111111-1111-4111-8111-111111111111:10000000-0000-4000-8000-000000000001' \
 '22222222-2222-4222-8222-222222222222:10000000-0000-4000-8000-000000000002' \
 '33333333-3333-4333-8333-333333333333:10000000-0000-4000-8000-000000000003'; do
 actor=${row%%:*}; case_id=${row#*:}
 psql_lab <<SQL
SET ROLE authenticated;
SET request.jwt.claim.sub='$actor';
DO \$\$BEGIN
 IF (SELECT count(*) FROM visura_retorno_lab.return_cases)<>1 THEN
   RAISE EXCEPTION 'RLS filtrado incorrecto para actor $actor';
 END IF;
 IF (SELECT count(*) FROM visura_retorno_lab.return_cases WHERE case_id='$case_id')<>1 THEN
   RAISE EXCEPTION 'RLS ocultó caso permitido o mostró caso indebido';
 END IF;
END\$\$;
SQL
done
echo 'PG17_RLS_CORUNA_FERROL_MIXED_PASS'
# Un lector puede leer su ruta pero no crear casos. La consulta anon tampoco.
if psql_lab > "$TMP/denied-insert.log" 2>&1 <<'SQL'
SET ROLE authenticated;
SET request.jwt.claim.sub='11111111-1111-4111-8111-111111111111';
INSERT INTO visura_retorno_lab.return_cases(case_id,warehouse,delivery_destination,load_code,source_scope,original_document_sha256,original_document_ref,source_contract_version,original_snapshot,opened_by,opened_at)
VALUES('10000000-0000-4000-8000-000000000004','COR_01_COR','CORUNA','LP26-19998','POST_DELIVERY_RETURN',repeat('d',64),'SYNTHETIC-DENIED','v2','{}','11111111-1111-4111-8111-111111111111',now());
SQL
then echo 'FAIL: escritura directa cliente permitida'; exit 68; fi
grep -Eiq 'permission denied|permiso denegado|42501' "$TMP/denied-insert.log" || { cat "$TMP/denied-insert.log"; exit 69; }
if psql_lab > "$TMP/denied-anon.log" 2>&1 <<'SQL'
SET ROLE anon;
SELECT count(*) FROM visura_retorno_lab.return_cases;
SQL
then echo 'FAIL: anon puede leer casos';exit 70; fi
grep -Eiq 'permission denied|permiso denegado|42501' "$TMP/denied-anon.log" || { cat "$TMP/denied-anon.log"; exit 71; }
echo 'PG17_EFFECTIVE_ROLE_DENIALS_PASS'
# Transacciones reales, sin persistir un rollback parcial.
psql_lab <<'SQL'
BEGIN;
INSERT INTO visura_retorno_lab.return_cases(case_id,warehouse,delivery_destination,load_code,source_scope,original_document_sha256,original_document_ref,source_contract_version,original_snapshot,opened_by,opened_at)
VALUES('10000000-0000-4000-8000-000000000099','COR_01_COR','CORUNA','LP26-19999','POST_DELIVERY_RETURN',repeat('e',64),'SYNTHETIC-ROLLBACK','v2','{}','11111111-1111-4111-8111-111111111111',now());
ROLLBACK;
DO $$BEGIN
 IF (SELECT count(*) FROM visura_retorno_lab.return_cases WHERE load_code='LP26-19999')<>0 THEN
  RAISE EXCEPTION 'ROLLBACK dejó registros parciales';
 END IF;
END$$;
SQL
echo 'PG17_ROLLBACK_PASS'
# Concurrencia: 2 conexiones reales intentan exactamente la misma LP.
# Debe persistir una sola fila por UNIQUE, con el perdedor rechazado.
for seq in A B; do
 cat > "$TMP/concurrent_$seq.sql" <<SQL
BEGIN;
INSERT INTO visura_retorno_lab.return_cases(case_id,warehouse,delivery_destination,load_code,source_scope,original_document_sha256,original_document_ref,source_contract_version,original_snapshot,opened_by,opened_at)
VALUES('10000000-0000-4000-8000-0000000000$seq','COR_01_COR','CORUNA','LP26-15555','POST_DELIVERY_RETURN',repeat('f',64),'SYNTHETIC-CONCURRENT','v2','{}','11111111-1111-4111-8111-111111111111',now());
SELECT pg_sleep(1);
COMMIT;
SQL
done
# Dos IDs diferenciados y fijos; cero datos empresariales.
sed -i 's/0000000000A/000000000051/' "$TMP/concurrent_A.sql"
sed -i 's/0000000000B/000000000052/' "$TMP/concurrent_B.sql"
(psql_lab < "$TMP/concurrent_A.sql" > "$TMP/concurrent_A.log" 2>&1) & A=$!
(psql_lab < "$TMP/concurrent_B.sql" > "$TMP/concurrent_B.log" 2>&1) & B=$!
a_ok=0;b_ok=0
if wait "$A";then a_ok=1;fi
if wait "$B";then b_ok=1;fi
[[ $((a_ok+b_ok)) -eq 1 ]] || { echo 'FAIL: concurrencia no produjo un ganador único';cat "$TMP/concurrent_"*.log;exit 72;}
if [[ $a_ok -eq 0 ]];then grep -q 'duplicate key' "$TMP/concurrent_A.log" || { cat "$TMP/concurrent_A.log"; exit 73; };fi
if [[ $b_ok -eq 0 ]];then grep -q 'duplicate key' "$TMP/concurrent_B.log" || { cat "$TMP/concurrent_B.log"; exit 74; };fi
psql_lab <<'SQL'
DO $$BEGIN
 IF (SELECT count(*) FROM visura_retorno_lab.return_cases WHERE load_code='LP26-15555' AND warehouse='COR_01_COR')<>1 THEN
 RAISE EXCEPTION 'No se preservó idempotencia de LP concurrente';
 END IF;
END$$;
SQL
echo 'PG17_TWO_SESSIONS_UNIQUE_PASS'
# Auditoría: idempotencia de action_id en tabla de eventos (servidor ficticio).
psql_lab <<'SQL'
INSERT INTO visura_retorno_lab.events(event_id,action_id,warehouse,case_id,actor_id,at,delivery_destination,type,previous_sha256,event_sha256,event_json)
VALUES('e0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','COR_01_COR','10000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111',now(),'CORUNA','LAB_OPEN',repeat('0',64),repeat('1',64),'{"ficticio":true}');
SQL
if psql_lab > "$TMP/denied-duplicate.log" 2>&1 <<'SQL'
INSERT INTO visura_retorno_lab.events(event_id,action_id,warehouse,case_id,actor_id,at,delivery_destination,type,previous_sha256,event_sha256,event_json)
VALUES('e0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000001','COR_01_COR','10000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111',now(),'CORUNA','LAB_OPEN',repeat('0',64),repeat('1',64),'{"ficticio":true}');
SQL
then echo 'FAIL: action_id duplicado registrado';exit 75;fi
grep -q 'duplicate key' "$TMP/denied-duplicate.log" || { cat "$TMP/denied-duplicate.log"; exit 76; }
echo 'PG17_ACTION_ID_DEDUP_PASS'
echo 'PG17_R1L7_EPHEMERAL_HOMOLOGATION_PASS'
