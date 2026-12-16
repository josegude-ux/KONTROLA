\set ON_ERROR_STOP on
-- Hojas de carga del panel PRUEBA_3 enviadas a imprimir, compartidas entre dispositivos.
reset role;
insert into public.kontrola_usuario_almacenes(usuario_id,almacen,activo)
values ('00000000-0000-0000-0000-000000000004','COR_02_NAR',true) on conflict do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select * from public.visura_p3_marcar_impresas('COR_01_COR',array['LP26-50001','LP26-50002']);
select test.assert((select count(*)=2 and bool_and(veces=1) from public.visura_p3_impresiones),'se marcan varias cargas a la vez');

-- Otro aparato del almacén la reimprime: suma una vez más y lo ve.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select * from public.visura_p3_marcar_impresas('COR_01_COR',array['LP26-50001']);
select test.assert((select veces=2 and ultima_en>=primera_en from public.visura_p3_impresiones where codigo='LP26-50001'),'la reimpresión suma una vez');

-- Hora del aparato: una hora atrás vale; una hora futura se cambia por la del servidor.
select * from public.visura_p3_marcar_impresas('COR_01_COR',array['LP26-50003'],now()-interval '1 hour');
select test.assert((select primera_en<now()-interval '50 minutes' from public.visura_p3_impresiones where codigo='LP26-50003'),'se respeta la hora del aparato sin red');
select * from public.visura_p3_marcar_impresas('COR_01_COR',array['LP26-50004'],now()+interval '1 day');
select test.assert((select primera_en<=clock_timestamp() from public.visura_p3_impresiones where codigo='LP26-50004'),'una hora futura no se acepta');

-- Datos inválidos.
do $$begin perform public.visura_p3_marcar_impresas('COR_01_COR',array[]::text[]);raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_p3_marcar_impresas('COR_01_COR',array['XX']);raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_p3_marcar_impresas('COR_01_COR',array['LP26-50001','LP26-50001']);raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;

-- Escritura directa prohibida.
do $$begin insert into public.visura_p3_impresiones(almacen,codigo,ultima_por) values('COR_01_COR','LP26-50009','00000000-0000-0000-0000-000000000003');raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
do $$begin update public.visura_p3_impresiones set veces=9;raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;

-- Otro almacén: ni ve ni marca.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
select test.assert((select count(*)=0 from public.visura_p3_impresiones),'otro almacén no ve las impresiones');
do $$begin perform public.visura_p3_marcar_impresas('COR_01_COR',array['LP26-50001']);raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;

-- Sin sesión.
select set_config('request.jwt.claim.sub','',false);
do $$begin perform public.visura_p3_marcar_impresas('COR_01_COR',array['LP26-50001']);raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;
reset role;
set role anon;
do $$begin perform public.visura_p3_marcar_impresas('COR_01_COR',array['LP26-50001']);raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
reset role;
select test.assert((select veces=2 from public.visura_p3_impresiones where codigo='LP26-50001'),'los intentos rechazados no cambian nada');
select 'VISURA_P3_IMPRESIONES_OK';
