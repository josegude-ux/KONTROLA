\set ON_ERROR_STOP on
-- Pedidos por cliente: solo administración; vale la marca más reciente y solo si la cantidad no ha cambiado.
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
create function pg_temp.ped(q numeric) returns jsonb language sql as $$
 select jsonb_build_object('codigo','LP26-81001','fecha',current_date,'documentos',2,
  'clientes','[{"codigo":"CLI1","nombre":"BAR UNO","direccion":"CALLE 1, 15001 A CORUÑA","telefono":""},{"codigo":"CLI2","nombre":"BAR DOS"}]'::jsonb,
  'lineas',jsonb_build_array(jsonb_build_object('c',0,'s','PRD0000001','d','VINO','q',q,'a',0),jsonb_build_object('c',0,'s','31004','d','LECHE','q',2,'a',0),
   jsonb_build_object('c',1,'s','PRD0000001','d','VINO','q',1,'a',0),jsonb_build_object('c',1,'s','PRD0000002','d','AGUA','q',0,'a',3)))$$;
create function pg_temp.dia() returns jsonb language sql as $$select e from jsonb_array_elements(public.visura_pedidos_dia('COR_01_COR',current_date)) e where e->>'codigo'='LP26-81001'$$;
select test.assert(public.visura_pedidos_guardar('COR_01_COR',pg_temp.ped(5))='nueva','guarda con dirección y código de otro proveedor');
select test.assert(public.visura_pedidos_carga('LP26-81001')#>>'{clientes,0,direccion}'='CALLE 1, 15001 A CORUÑA','devuelve la dirección');
select test.assert(public.visura_pedidos_marcar('LP26-81001','CLI1','[{"s":"PRD0000001","p":5,"e":"ok"},{"s":"31004","p":2,"e":"incidencia","n":1,"t":"falta","o":"rota"}]')=2,'marca dos');
select test.assert((select (d->>'pdf')::boolean and d->>'clientes'='2' and d->>'articulos'='3' and d->>'hechos'='2' and d->>'incidencias'='1' from pg_temp.dia() d),'resumen del día sin contar abonos');
select test.assert(public.visura_pedidos_marcar('LP26-81001','CLI1','[{"s":"PRD0000001","p":5,"e":"pendiente"}]',now()-interval '1 hour')=0,'una marca antigua que llega tarde no pisa');
select test.assert(public.visura_pedidos_guardar('COR_01_COR',pg_temp.ped(6))='actualizada','PDF nuevo');
select test.assert((select d->>'hechos'='1' from pg_temp.dia() d),'con otra cantidad vuelve a pendiente');
do $$begin perform public.visura_pedidos_marcar('LP26-81001','CLI9','[{"s":"PRD0000001","p":5,"e":"ok"}]');raise exception 'NO_DEBE';exception when invalid_parameter_value then null;end$$;
do $$begin perform public.visura_pedidos_marcar('LP26-81001','CLI1','[{"s":"PRD0000001","p":5,"e":"incidencia"}]');raise exception 'NO_DEBE';exception when invalid_parameter_value then null;end$$;
do $$begin perform 1 from public.visura_pedidos_marcas;raise exception 'NO_DEBE';exception when insufficient_privilege then null;end$$;
-- Orden de reparto
select test.assert(public.visura_pedidos_orden_leer('LP26-81001')='{"orden":null,"en":null,"previos":[]}','sin orden');
select test.assert(public.visura_pedidos_ordenar('LP26-81001',array['CLI2','CLI1']),'guarda el orden');
select test.assert(not public.visura_pedidos_ordenar('LP26-81001',array['CLI1','CLI2'],now()-interval '1 hour'),'un orden antiguo que llega tarde no pisa');
select test.assert(public.visura_pedidos_orden_leer('LP26-81001')->'orden'='["CLI2","CLI1"]','devuelve el orden');
select test.assert(public.visura_pedidos_guardar('COR_01_COR',pg_temp.ped(5)||'{"codigo":"LP26-81002"}')='nueva','otra carga con los mismos clientes');
select test.assert(public.visura_pedidos_orden_leer('LP26-81002')->'previos'='[["CLI2","CLI1"]]','propone el de otra carga');
do $$begin perform public.visura_pedidos_ordenar('LP26-81001',array['CLI1','CLI1']);raise exception 'NO_DEBE';exception when invalid_parameter_value then null;end$$;
do $$begin perform 1 from public.visura_pedidos_orden;raise exception 'NO_DEBE';exception when insufficient_privilege then null;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$begin perform public.visura_pedidos_orden_leer('LP26-81001');raise exception 'NO_DEBE';exception when insufficient_privilege then null;end$$;
do $$begin perform public.visura_pedidos_ordenar('LP26-81001',array['CLI1']);raise exception 'NO_DEBE';exception when insufficient_privilege then null;end$$;
do $$begin perform public.visura_pedidos_dia('COR_01_COR',current_date);raise exception 'NO_DEBE';exception when insufficient_privilege then null;end$$;
do $$begin perform public.visura_pedidos_carga('LP26-81001');raise exception 'NO_DEBE';exception when insufficient_privilege then null;end$$;
do $$begin perform public.visura_pedidos_marcar('LP26-81001','CLI1','[{"s":"PRD0000001","p":6,"e":"ok"}]');raise exception 'NO_DEBE';exception when insufficient_privilege then null;end$$;
reset role;
select 'VISURA_PEDIDOS_OK';
