\set ON_ERROR_STOP on
-- Clientes de cada artículo (PDF de facturas): se guarda una vez por carga y se consulta por artículo.
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
create function pg_temp.fac(cod text,fec date,docs int,q numeric) returns jsonb language sql as $$
 select jsonb_build_object('codigo',cod,'fecha',fec,'documentos',docs,'nif','NO',
  'clientes','[{"codigo":"CLI1","nombre":"BAR UNO","telefono":"600000001","nif":"NO"},{"codigo":"CLI2","nombre":"BAR DOS","telefono":""}]'::jsonb,
  'lineas',jsonb_build_array(jsonb_build_object('c',0,'s','PRD0000001','d','VINO','q',q,'a',0),jsonb_build_object('c',1,'s','PRD0000002','d','AGUA','q',0,'a',3)))$$;
select test.assert(public.visura_facturas_guardar('COR_01_COR',pg_temp.fac('LP26-80000',current_date-100,1,1))='nueva','antigua de más de 90 días');
select test.assert(public.visura_facturas_guardar('COR_01_COR',pg_temp.fac('LP26-80001',current_date,5,4))='nueva','nueva');
select test.assert(public.visura_facturas_guardar('COR_01_COR',pg_temp.fac('LP26-80001',current_date,2,9))='menos','con menos facturas no pisa');
select test.assert(public.visura_facturas_consultar('COR_01_COR',array['LP26-80001','LP26-80000','LP26-80009'],array['PRD0000001'])
 =jsonb_build_array(jsonb_build_object('codigo','LP26-80001','clientes','[{"s":"PRD0000001","n":"BAR UNO","t":"600000001","q":4,"a":0}]'::jsonb)),'consulta por artículo y retirada a los 90 días');
select test.assert(public.visura_facturas_guardar('COR_01_COR',pg_temp.fac('LP26-80001',current_date,2,9),true)='actualizada','con confirmación sí');
do $$ begin
 perform public.visura_facturas_guardar('COR_01_COR',pg_temp.fac('MAL',current_date,1,1));raise exception 'NO_DEBE';
exception when invalid_parameter_value then null; end $$;
do $$ begin
 perform 1 from public.visura_facturas_cargas;raise exception 'NO_DEBE';
exception when insufficient_privilege then null; end $$;
reset role;
select test.assert((select clientes::text||lineas::text from public.visura_facturas_cargas where codigo='LP26-80001') not like '%nif%','no guarda campos de más');
set role anon;
do $$ begin
 perform public.visura_facturas_consultar('COR_01_COR',array['LP26-80001'],array['PRD0000001']);raise exception 'NO_DEBE';
exception when insufficient_privilege then null; end $$;
reset role;
select 'VISURA_FACTURAS_OK';
