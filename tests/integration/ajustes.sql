\set ON_ERROR_STOP on
-- Ajustes manuales del panel PRUEBA_3 (destino y ruta) compartidos entre dispositivos.
reset role;
insert into public.kontrola_usuario_almacenes(usuario_id,almacen,activo)
values ('00000000-0000-0000-0000-000000000004','COR_02_NAR',true) on conflict do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select * from public.visura_p3_guardar_ajuste('COR_01_COR','LP26-40001','destino','FERROL');
select * from public.visura_p3_guardar_ajuste('COR_01_COR','LP26-40001','ruta','  Ruta 7  ');
select test.assert((select destino='FERROL' and ruta='Ruta 7' and revision=2 from public.visura_p3_ajustes where codigo='LP26-40001'),'un operario guarda destino y ruta sin borrar el otro campo');

-- Otro dispositivo/usuario del mismo almacén lo ve y puede cambiarlo; gana el último.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select test.assert((select count(*)=1 from public.visura_p3_ajustes where codigo='LP26-40001'),'el ajuste se ve desde otra cuenta del almacén');
select * from public.visura_p3_guardar_ajuste('COR_01_COR','LP26-40001','destino','CORUÑA');
select test.assert((select destino='CORUÑA' and ruta='Ruta 7' and revision=3 from public.visura_p3_ajustes where codigo='LP26-40001'),'gana el último cambio');

-- Valores inválidos.
do $$begin perform public.visura_p3_guardar_ajuste('COR_01_COR','LP26-40001','destino','MADRID');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_p3_guardar_ajuste('COR_01_COR','LP26-40001','peso','1');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_p3_guardar_ajuste('COR_01_COR','XX','ruta','a');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_p3_guardar_ajuste('COR_01_COR','LP26-40001','ruta',repeat('x',121));raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;

-- Escritura directa prohibida: solo mediante la función.
do $$begin insert into public.visura_p3_ajustes(almacen,codigo,actualizado_por) values('COR_01_COR','LP26-40002','00000000-0000-0000-0000-000000000003');raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
do $$begin update public.visura_p3_ajustes set destino='FERROL';raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;

-- Usuario de otro almacén: ni ve ni escribe.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
select test.assert((select count(*)=0 from public.visura_p3_ajustes),'otro almacén no ve los ajustes de COR_01_COR');
do $$begin perform public.visura_p3_guardar_ajuste('COR_01_COR','LP26-40001','destino','FERROL');raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;

-- Sin sesión.
select set_config('request.jwt.claim.sub','',false);
do $$begin perform public.visura_p3_guardar_ajuste('COR_01_COR','LP26-40001','destino','FERROL');raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;
reset role;
set role anon;
do $$begin perform public.visura_p3_guardar_ajuste('COR_01_COR','LP26-40001','destino','FERROL');raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
reset role;
select test.assert((select destino='CORUÑA' and revision=3 from public.visura_p3_ajustes where codigo='LP26-40001'),'los intentos rechazados no cambian nada');
select 'VISURA_P3_AJUSTES_OK';
