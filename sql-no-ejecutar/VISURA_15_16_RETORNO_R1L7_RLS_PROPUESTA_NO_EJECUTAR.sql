-- VISURA 15/16 · RETORNO R1/L7 — PROPUESTA DOCUMENTAL, NO EJECUTAR.
-- No aplicado a PostgreSQL, Supabase ni Business Central. Requiere revisión de 00/200.
-- NO instala privilegios productivos. Fuente única de identidad futura: auth.uid()
-- Objetivo: dos etapas separadas de verificación previa a salida y recepción posterior.
-- warehouse = sourceWarehouse técnico, NO destino de reparto.
-- COR_02_FER era un alias LAB erróneo y queda INVALIDADO. NO equivale a COR_02_NAR.
-- F19711.pdf implica DESTINO FERROL, nunca autorización de preparación desde COR2.
-- UNICAMENTE PROPUESTA DOCUMENTAL: membresías de origen Y destino; sin grants de escritura.
-- Ejecutar solo en PostgreSQL desechable previa autorización específica, con roles
-- auth/anon/authenticated y contratos de carga realmente acreditados.
-- TODOS los valores de la prueba deben ser sintéticos, jamás datos empresariales.
BEGIN;
CREATE SCHEMA visura_retorno_lab;
REVOKE ALL ON SCHEMA visura_retorno_lab FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA visura_retorno_lab TO authenticated;

CREATE TABLE visura_retorno_lab.membership (
  actor_id uuid NOT NULL,
  warehouse text NOT NULL CHECK(warehouse IN ('COR_01_COR','COR_02_NAR')),
  delivery_destination text NOT NULL CHECK(delivery_destination IN ('CORUNA','FERROL')),
  role text NOT NULL CHECK(role IN ('recepcion','administracion','consulta')),
  active boolean NOT NULL DEFAULT true,
  PRIMARY KEY(actor_id,warehouse,delivery_destination,role)
);
CREATE TABLE visura_retorno_lab.return_cases (
  case_id uuid PRIMARY KEY,
  warehouse text NOT NULL CHECK(warehouse IN ('COR_01_COR','COR_02_NAR')),
  delivery_destination text NOT NULL CHECK(delivery_destination IN ('CORUNA','FERROL')),
  mixed_group_id text, -- requiere validación externa: mismo LP, orígenes técnicos independientes
  load_code text NOT NULL CHECK(load_code ~ '^LP[0-9]{2}-[0-9]{4,6}$'),
  source_scope text NOT NULL CHECK(source_scope='POST_DELIVERY_RETURN'),
  original_document_sha256 text NOT NULL CHECK(original_document_sha256 ~ '^[a-f0-9]{64}$'),
  original_document_ref text NOT NULL,
  source_contract_version text NOT NULL,
  original_snapshot jsonb NOT NULL,
  opened_by uuid NOT NULL,
  opened_at timestamptz NOT NULL,
  physically_closed_by uuid,
  physically_closed_at timestamptz,
  physical_state text NOT NULL DEFAULT 'DRAFT' CHECK(physical_state IN ('DRAFT','CLOSED_OPERATIONAL')),
  UNIQUE(warehouse,load_code,source_scope),
  CHECK((physically_closed_by IS NULL AND physically_closed_at IS NULL AND physical_state='DRAFT')
   OR (physically_closed_by IS NOT NULL AND physically_closed_at IS NOT NULL AND physical_state='CLOSED_OPERATIONAL'))
);
CREATE TABLE visura_retorno_lab.return_incidents (
  incident_id uuid PRIMARY KEY,
  case_id uuid NOT NULL REFERENCES visura_retorno_lab.return_cases(case_id),
  warehouse text NOT NULL CHECK(warehouse IN ('COR_01_COR','COR_02_NAR')),
  delivery_destination text NOT NULL CHECK(delivery_destination IN ('CORUNA','FERROL')),
  type text NOT NULL CHECK(type IN ('WRONG_REFERENCE','MISSING','QUANTITY_DIFFERENCE','UNLISTED','OTHER')),
  original_line_id text,
  expected_snapshot jsonb,
  actual_reported jsonb NOT NULL,
  detail text NOT NULL DEFAULT '',
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL,
  source_scope text NOT NULL DEFAULT 'POST_DELIVERY_RETURN' CHECK(source_scope='POST_DELIVERY_RETURN')
);
CREATE TABLE visura_retorno_lab.administrative_resolutions (
  incident_id uuid PRIMARY KEY REFERENCES visura_retorno_lab.return_incidents(incident_id),
  case_id uuid NOT NULL REFERENCES visura_retorno_lab.return_cases(case_id),
  warehouse text NOT NULL CHECK(warehouse IN ('COR_01_COR','COR_02_NAR')),
  delivery_destination text NOT NULL CHECK(delivery_destination IN ('CORUNA','FERROL')),
  decision text NOT NULL CHECK(decision IN ('RESOLVED','REJECTED')),
  note text NOT NULL CHECK(length(btrim(note))>=8),
  resolved_by uuid NOT NULL,
  resolved_at timestamptz NOT NULL,
  source_scope text NOT NULL DEFAULT 'POST_DELIVERY_RETURN' CHECK(source_scope='POST_DELIVERY_RETURN')
);
CREATE TABLE visura_retorno_lab.events (
  event_id uuid PRIMARY KEY,
  action_id uuid NOT NULL UNIQUE,
  warehouse text NOT NULL CHECK(warehouse IN ('COR_01_COR','COR_02_NAR')),
  case_id uuid NOT NULL REFERENCES visura_retorno_lab.return_cases(case_id),
  actor_id uuid NOT NULL,
  at timestamptz NOT NULL,
  delivery_destination text NOT NULL CHECK(delivery_destination IN ('CORUNA','FERROL')),
  type text NOT NULL,
  previous_sha256 text NOT NULL CHECK(previous_sha256 ~ '^[a-f0-9]{64}$'),
  event_sha256 text NOT NULL CHECK(event_sha256 ~ '^[a-f0-9]{64}$'),
  event_json jsonb NOT NULL,
  source_scope text NOT NULL DEFAULT 'POST_DELIVERY_RETURN' CHECK(source_scope='POST_DELIVERY_RETURN')
);

-- Una fila administrada por servidor: el usuario NO puede editar membresías.
ALTER TABLE visura_retorno_lab.membership ENABLE ROW LEVEL SECURITY;
ALTER TABLE visura_retorno_lab.membership FORCE ROW LEVEL SECURITY;
CREATE POLICY membership_visible_to_self ON visura_retorno_lab.membership FOR SELECT TO authenticated
  USING(actor_id=auth.uid() AND active);
REVOKE ALL ON visura_retorno_lab.membership FROM PUBLIC,anon,authenticated;
GRANT SELECT ON visura_retorno_lab.membership TO authenticated;

ALTER TABLE visura_retorno_lab.return_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE visura_retorno_lab.return_cases FORCE ROW LEVEL SECURITY;
CREATE POLICY return_cases_warehouse_read ON visura_retorno_lab.return_cases FOR SELECT TO authenticated
  USING(EXISTS(SELECT 1 FROM visura_retorno_lab.membership m
    WHERE m.actor_id=auth.uid() AND m.warehouse=return_cases.warehouse AND m.delivery_destination=return_cases.delivery_destination AND m.active));
CREATE POLICY return_cases_open_by_reception ON visura_retorno_lab.return_cases FOR INSERT TO authenticated
  WITH CHECK(source_scope='POST_DELIVERY_RETURN' AND opened_by=auth.uid()
    AND EXISTS(SELECT 1 FROM visura_retorno_lab.membership m WHERE m.actor_id=auth.uid()
      AND m.warehouse=return_cases.warehouse AND m.delivery_destination=return_cases.delivery_destination AND m.role='recepcion' AND m.active));

ALTER TABLE visura_retorno_lab.return_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE visura_retorno_lab.return_incidents FORCE ROW LEVEL SECURITY;
CREATE POLICY return_incidents_warehouse_read ON visura_retorno_lab.return_incidents FOR SELECT TO authenticated
  USING(EXISTS(SELECT 1 FROM visura_retorno_lab.membership m WHERE m.actor_id=auth.uid()
    AND m.warehouse=return_incidents.warehouse AND m.delivery_destination=return_incidents.delivery_destination AND m.active));
CREATE POLICY return_incidents_reception_only ON visura_retorno_lab.return_incidents FOR INSERT TO authenticated
  WITH CHECK(source_scope='POST_DELIVERY_RETURN' AND created_by=auth.uid()
    AND EXISTS(SELECT 1 FROM visura_retorno_lab.membership m WHERE m.actor_id=auth.uid()
      AND m.warehouse=return_incidents.warehouse AND m.delivery_destination=return_incidents.delivery_destination AND m.role='recepcion' AND m.active)
    AND EXISTS(SELECT 1 FROM visura_retorno_lab.return_cases c WHERE c.case_id=return_incidents.case_id
      AND c.warehouse=return_incidents.warehouse AND c.delivery_destination=return_incidents.delivery_destination AND c.physical_state='DRAFT'));

ALTER TABLE visura_retorno_lab.administrative_resolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE visura_retorno_lab.administrative_resolutions FORCE ROW LEVEL SECURITY;
CREATE POLICY return_resolutions_warehouse_read ON visura_retorno_lab.administrative_resolutions FOR SELECT TO authenticated
  USING(EXISTS(SELECT 1 FROM visura_retorno_lab.membership m WHERE m.actor_id=auth.uid()
    AND m.warehouse=administrative_resolutions.warehouse AND m.delivery_destination=administrative_resolutions.delivery_destination AND m.active));
CREATE POLICY return_resolutions_admin_after_close ON visura_retorno_lab.administrative_resolutions FOR INSERT TO authenticated
  WITH CHECK(source_scope='POST_DELIVERY_RETURN' AND resolved_by=auth.uid()
    AND EXISTS(SELECT 1 FROM visura_retorno_lab.membership m WHERE m.actor_id=auth.uid()
      AND m.warehouse=administrative_resolutions.warehouse AND m.delivery_destination=administrative_resolutions.delivery_destination AND m.role='administracion' AND m.active)
    AND EXISTS(SELECT 1 FROM visura_retorno_lab.return_incidents i
      JOIN visura_retorno_lab.return_cases c ON c.case_id=i.case_id
      WHERE i.incident_id=administrative_resolutions.incident_id
        AND i.case_id=administrative_resolutions.case_id
        AND i.warehouse=administrative_resolutions.warehouse AND i.delivery_destination=administrative_resolutions.delivery_destination
        AND c.warehouse=administrative_resolutions.warehouse AND c.delivery_destination=administrative_resolutions.delivery_destination
        AND c.physical_state='CLOSED_OPERATIONAL'
        AND c.physically_closed_by IS DISTINCT FROM auth.uid()));

ALTER TABLE visura_retorno_lab.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE visura_retorno_lab.events FORCE ROW LEVEL SECURITY;
CREATE POLICY return_events_warehouse_read ON visura_retorno_lab.events FOR SELECT TO authenticated
  USING(EXISTS(SELECT 1 FROM visura_retorno_lab.membership m WHERE m.actor_id=auth.uid()
    AND m.warehouse=events.warehouse AND m.delivery_destination=events.delivery_destination AND m.active));
-- Escribir eventos exige RPC futura revisada, atómica, no expuesta ahora.
REVOKE ALL ON ALL TABLES IN SCHEMA visura_retorno_lab FROM PUBLIC,anon,authenticated;
GRANT SELECT ON visura_retorno_lab.membership,visura_retorno_lab.return_cases,
 visura_retorno_lab.return_incidents,visura_retorno_lab.administrative_resolutions,
 visura_retorno_lab.events TO authenticated;
-- No conceder INSERT/UPDATE/DELETE en esta propuesta: el acceso se mantiene INERTE.
-- ACL de INSERT futuras solo via RPC SECURITY DEFINER auditada con pruebas de RLS
-- y contrato de fuente original firmado; NO implementar un acceso directo.
-- Las políticas read/write y las FK/constraints para grupos mixtos requieren homologación
-- PostgreSQL17 con dos sesiones, antes de cualquier autorización productiva.
-- UPDATE/DELETE y desencadenantes de inventario/BC permanecen PROHIBIDOS.
COMMIT;
-- ¡ADVERTENCIA! NO EJECUTAR ESTA PROPUESTA. Es solo el borrador de un esquema aislado.
