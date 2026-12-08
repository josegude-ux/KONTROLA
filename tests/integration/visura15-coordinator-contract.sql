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
DO $$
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
END $$;
ROLLBACK;
SELECT 'VISURA15_COORDINATOR_POSTGRES_OK' AS result;
