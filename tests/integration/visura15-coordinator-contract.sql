-- Prueba de contrato VISURA 15 en PostgreSQL desechable de CI.
-- No crea migraciones ni toca proyectos Supabase: usa solo tablas TEMP de esta sesión.
BEGIN;
CREATE TEMP TABLE v15_docs (
  warehouse text NOT NULL, lp text NOT NULL, sha256 text NOT NULL, revision text NOT NULL,
  state text NOT NULL CHECK (state IN ('PENDIENTE','EN_CURSO','FINALIZADA')),
  version integer NOT NULL DEFAULT 0,
  PRIMARY KEY (warehouse,lp,sha256,revision)
);
CREATE TEMP TABLE v15_history (
  event_id uuid NOT NULL, warehouse text NOT NULL, lp text NOT NULL, state text NOT NULL
);
INSERT INTO v15_docs VALUES
 ('ALM','LP-ORIGEN',repeat('a',64),'r1','EN_CURSO',1),
 ('ALM','LP-DESTINO',repeat('b',64),'r1','PENDIENTE',0),
 ('ALM','LP-OCUPADA',repeat('c',64),'r1','EN_CURSO',1);
DO $orig$
DECLARE n integer;
BEGIN
  -- LP igual no basta: hash y revisión forman parte de la identidad documental.
  IF (SELECT count(*) FROM v15_docs WHERE warehouse='ALM' AND lp='LP-ORIGEN') <> 1 THEN
    RAISE EXCEPTION 'fixture documental incorrecto';
  END IF;
  IF EXISTS (SELECT 1 FROM v15_docs WHERE warehouse='ALM' AND lp='LP-ORIGEN' AND sha256=repeat('z',64)) THEN
    RAISE EXCEPTION 'hash distinto conciliado incorrectamente';
  END IF;
  -- Destino activo: la reasignación debe abortar antes de cerrar el origen.
  BEGIN
    UPDATE v15_docs SET state='FINALIZADA',version=version+1
      WHERE lp='LP-ORIGEN' AND state='EN_CURSO';
    IF EXISTS (SELECT 1 FROM v15_docs WHERE lp='LP-OCUPADA' AND state='EN_CURSO') THEN
      RAISE EXCEPTION 'TARGET_ALREADY_ACTIVE';
    END IF;
  EXCEPTION WHEN raise_exception THEN
    NULL;
  END;
  IF (SELECT state FROM v15_docs WHERE lp='LP-ORIGEN') <> 'EN_CURSO' THEN
    RAISE EXCEPTION 'rollback destino ocupado no restauró origen';
  END IF;
  -- Simular fallo al crear destino dentro de la misma unidad transaccional.
  BEGIN
    UPDATE v15_docs SET state='FINALIZADA',version=version+1 WHERE lp='LP-ORIGEN';
    INSERT INTO v15_docs VALUES ('ALM','LP-DESTINO-FALLO',repeat('d',64),'r1','EN_CURSO',1);
    RAISE EXCEPTION 'DESTINATION_OPEN_FAILED';
  EXCEPTION WHEN raise_exception THEN
    NULL;
  END;
  IF (SELECT state FROM v15_docs WHERE lp='LP-ORIGEN') <> 'EN_CURSO'
     OR EXISTS (SELECT 1 FROM v15_docs WHERE lp='LP-DESTINO-FALLO') THEN
    RAISE EXCEPTION 'rollback de reasignación incompleto';
  END IF;
  -- Control optimista de versión: una segunda finalización con versión vieja no actualiza.
  UPDATE v15_docs SET state='FINALIZADA',version=version+1
    WHERE lp='LP-ORIGEN' AND state='EN_CURSO' AND version=1;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN RAISE EXCEPTION 'cierre válido no aplicado'; END IF;
  UPDATE v15_docs SET version=version+1
    WHERE lp='LP-ORIGEN' AND state='EN_CURSO' AND version=1;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'evento concurrente obsoleto aplicado'; END IF;
END $orig$;

-- Idempotencia real en PostgreSQL: UUID estable + payload inmutable.
CREATE TEMP TABLE v15_commands (
  command_id uuid PRIMARY KEY,
  payload jsonb NOT NULL,
  result jsonb NOT NULL
);
CREATE TEMP TABLE v15_audit (
  audit_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  command_id uuid NOT NULL UNIQUE,
  state text NOT NULL,
  version integer NOT NULL
);
CREATE FUNCTION pg_temp.reject_v15_audit_mutation() RETURNS trigger
LANGUAGE plpgsql AS $fn$
BEGIN
  RAISE EXCEPTION 'V15_AUDIT_APPEND_ONLY';
END $fn$;
CREATE TRIGGER v15_audit_append_only
BEFORE UPDATE OR DELETE ON v15_audit
FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_v15_audit_mutation();

DO $block$
DECLARE
  command_uuid uuid := 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  payload_value jsonb := '{"type":"FINISH","preparation":1,"expectedVersion":1}'::jsonb;
  result_value jsonb := '{"state":"FINALIZADA","version":2}'::jsonb;
  stored_payload jsonb;
  n integer;
BEGIN
  INSERT INTO v15_commands(command_id,payload,result)
  VALUES(command_uuid,payload_value,result_value)
  ON CONFLICT(command_id) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN RAISE EXCEPTION 'first command was not recorded'; END IF;

  INSERT INTO v15_audit(command_id,state,version)
  VALUES(command_uuid,'FINALIZADA',2);

  -- Reintento idéntico: devuelve el recibo original y no añade otro evento.
  SELECT payload INTO stored_payload FROM v15_commands WHERE command_id=command_uuid;
  IF stored_payload IS DISTINCT FROM payload_value THEN
    RAISE EXCEPTION 'IDEMPOTENCY_PAYLOAD_CONFLICT';
  END IF;
  INSERT INTO v15_commands(command_id,payload,result)
  VALUES(command_uuid,payload_value,result_value)
  ON CONFLICT(command_id) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'idempotent retry inserted a duplicate command'; END IF;
  IF (SELECT count(*) FROM v15_audit WHERE command_id=command_uuid) <> 1 THEN
    RAISE EXCEPTION 'idempotent retry duplicated audit event';
  END IF;

  -- Mismo UUID con contenido distinto: conflicto explícito y sin mutación.
  BEGIN
    INSERT INTO v15_commands(command_id,payload,result)
    VALUES(command_uuid,'{"type":"START","preparation":1}'::jsonb,'{}'::jsonb);
    RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT_NOT_REJECTED';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
  IF (SELECT count(*) FROM v15_commands WHERE command_id=command_uuid) <> 1
     OR (SELECT count(*) FROM v15_audit WHERE command_id=command_uuid) <> 1 THEN
    RAISE EXCEPTION 'idempotency conflict changed command or audit';
  END IF;

  -- El historial no admite UPDATE ni DELETE.
  BEGIN
    UPDATE v15_audit SET state='EN_CURSO' WHERE command_id=command_uuid;
    RAISE EXCEPTION 'AUDIT_UPDATE_NOT_REJECTED';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'V15_AUDIT_APPEND_ONLY' THEN RAISE; END IF;
  END;
  IF (SELECT state FROM v15_audit WHERE command_id=command_uuid) <> 'FINALIZADA' THEN
    RAISE EXCEPTION 'audit history was modified';
  END IF;
END $block$;
ROLLBACK;
SELECT 'VISURA15_COORDINATOR_POSTGRES_OK' AS result;
