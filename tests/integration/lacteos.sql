\set ON_ERROR_STOP on
-- Informes de yogures y leche: una hoja por carga (vale la impresa más tarde) y evolución.
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
create function pg_temp.hoja(cod text,fec text,imp text,lin text) returns jsonb language sql as $$
 select jsonb_build_array(jsonb_build_object('codigo',cod,'fecha',fec,'ruta','FC 1','pesoKg',100.5,'impresa',imp,'clientes','[{"nombre":"UNO","codigo":"CLI1"},{"nombre":"DOS","codigo":"CLI2"}]'::jsonb,'lineas',lin::jsonb))$$;
select test.assert((select out_resultado='nueva' from public.visura_lacteos_guardar('COR_01_COR',pg_temp.hoja('LP26-70001','2026-12-16','2026-12-15T17:56','[{"c":0,"s":"PRD0000001","d":"YOGUR","q":10,"u":"PACK","l":"ZFRIO","f":"yogur"},{"c":1,"s":"PRD0000002","d":"QUESO","q":2.5,"u":"KG","l":"","f":"queso"},{"c":1,"s":"PRD0000003","d":"DEV. YOGUR","q":-4,"u":"UD","l":"","f":"yogur"}]'))),'nueva');
select test.assert((select out_resultado='igual' from public.visura_lacteos_guardar('COR_01_COR',pg_temp.hoja('LP26-70001','2026-12-16','2026-12-15T17:56','[{"c":0,"s":"PRD0000001","d":"YOGUR","q":10,"u":"PACK","l":"ZFRIO","f":"yogur"}]'))),'repetida');
select test.assert((select out_resultado='antigua' from public.visura_lacteos_guardar('COR_01_COR',pg_temp.hoja('LP26-70001','2026-12-16','2026-12-15T10:00','[{"c":0,"s":"PRD0000001","d":"YOGUR","q":99,"u":"PACK","l":"ZFRIO","f":"yogur"}]'))),'antigua no pisa');
select test.assert((select yogur=10 and kg=2.5 and devueltas=4 and lineas=2 and entregas=2 and cargas=1 and peso=100.5 from public.visura_lacteos_evolucion('COR_01_COR','dia','2026-12-01','2026-12-31')),'evolución por día');
select test.assert((select out_resultado='actualizada' from public.visura_lacteos_guardar('COR_01_COR',pg_temp.hoja('LP26-70001','2026-12-17','2026-12-15T18:30','[{"c":0,"s":"PRD0000001","d":"YOGUR","q":7,"u":"PACK","l":"ZFRIO","f":"yogur"},{"c":0,"s":"PRD0000004","d":"LECHE","q":3,"u":"CAJA","l":"L01","f":"leche"}]'))),'vale la más tarde');
select public.visura_lacteos_guardar('COR_01_COR',pg_temp.hoja('LP26-70002','2026-11-30','2026-11-29T18:30','[{"c":0,"s":"PRD0000005","d":"NATA","q":5,"u":"BRIK","l":"","f":"nata"}]'));
select test.assert((select count(*)=2 and sum(yogur)=7 and sum(leche)=3 and sum(otros)=5 from public.visura_lacteos_evolucion('COR_01_COR','mes','2026-01-01','2026-12-31')),'evolución por mes');
select test.assert((select count(*)=1 and sum(cargas)=2 from public.visura_lacteos_evolucion('COR_01_COR','anio','2020-01-01','2099-12-31')),'evolución por año');
do $$begin perform public.visura_lacteos_guardar('COR_01_COR','[]');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_lacteos_guardar('COR_01_COR',pg_temp.hoja('LP26-70003','2026-12-16','2026-12-15T17:56','[{"c":0,"s":"PRD0000001","d":"X","q":"10","u":"PACK","f":"yogur"}]'));raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_lacteos_evolucion('COR_01_COR','semana','2026-12-01','2026-12-31');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin delete from public.visura_lacteos_hojas;raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
select test.assert((select count(*)=0 from public.visura_lacteos_hojas),'otro almacén no ve');
do $$begin perform public.visura_lacteos_evolucion('COR_01_COR','dia','2026-12-01','2026-12-31');raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;
select set_config('request.jwt.claim.sub','',false);
do $$begin perform public.visura_lacteos_guardar('COR_01_COR',pg_temp.hoja('LP26-70004','2026-12-16','2026-12-15T17:56','[]'));raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;
reset role;
select 'VISURA_LACTEOS_OK';
