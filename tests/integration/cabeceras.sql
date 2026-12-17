\set ON_ERROR_STOP on
-- Cabecera de hojas (repartidor/observaciones) compartida entre móviles.
reset role;
insert into public.kontrola_usuario_almacenes(usuario_id,almacen,activo)
values ('00000000-0000-0000-0000-000000000004','COR_02_NAR',true) on conflict do nothing;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select test.assert(public.visura_p3_guardar_cabeceras('COR_01_COR','[{"codigo":"LP26-60001","repartidor":" JUAN PEREZ ","observaciones":"Llamar"},{"codigo":"LP26-60002","repartidor":"ANA"}]')=2,'guarda varias');
select test.assert((select repartidor='JUAN PEREZ' and observaciones='Llamar' and acompanante='' from public.visura_p3_cabeceras where codigo='LP26-60001'),'recorta espacios');
select test.assert(public.visura_p3_guardar_cabeceras('COR_01_COR','[{"codigo":"LP26-60001","repartidor":"JUAN PEREZ","observaciones":"Llamar"}]')=0,'sin cambios no reescribe');
select test.assert(public.visura_p3_guardar_cabeceras('COR_01_COR','[{"codigo":"LP26-60001","repartidor":"JUAN PEREZ","observaciones":"Otra"}]')=1,'cambio se guarda');
select test.assert(public.visura_p3_guardar_cabeceras('COR_01_COR','[{"codigo":"LP26-60002","repartidor":"ANA","destino":"FERROL"}]')=1,'guarda destino');
select test.assert((select destino='FERROL' from public.visura_p3_cabeceras where codigo='LP26-60002'),'destino Ferrol');
do $$begin perform public.visura_p3_guardar_cabeceras('COR_01_COR','[{"codigo":"LP26-60002","destino":"LUGO"}]');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_p3_guardar_cabeceras('COR_01_COR','[]');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_p3_guardar_cabeceras('COR_01_COR','[{"codigo":"XX"}]');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_p3_guardar_cabeceras('COR_01_COR','[{"codigo":"LP26-60001"},{"codigo":"LP26-60001"}]');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin insert into public.visura_p3_cabeceras(almacen,codigo,actualizado_por) values('COR_01_COR','LP26-60009','00000000-0000-0000-0000-000000000002');raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
select test.assert((select count(*)=0 from public.visura_p3_cabeceras),'otro almacén no ve');
do $$begin perform public.visura_p3_guardar_cabeceras('COR_01_COR','[{"codigo":"LP26-60001"}]');raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;
select set_config('request.jwt.claim.sub','',false);
do $$begin perform public.visura_p3_guardar_cabeceras('COR_01_COR','[{"codigo":"LP26-60001"}]');raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;
reset role;
select 'VISURA_P3_CABECERAS_OK';
