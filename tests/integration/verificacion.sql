\set ON_ERROR_STOP on
-- Verificación física compartida entre dispositivos (Control de Cargas).
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select public.visura_p3_verif_marcar('COR_01_COR','LP26-60001',repeat('a',64),0,'ok');
select public.visura_p3_verif_marcar('COR_01_COR','LP26-60001',repeat('a',64),1,'incident',3,'faltan 2');
select test.assert((select count(*)=2 from public.visura_p3_verif_lineas),'se guardan las líneas marcadas');

-- Otro aparato del almacén ve lo marcado y puede deshacer una línea.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select test.assert((select count(*)=2 from public.visura_p3_verif_lineas where codigo='LP26-60001'),'otro aparato ve el avance');
select public.visura_p3_verif_marcar('COR_01_COR','LP26-60001',repeat('a',64),0,'pending');
select test.assert((select count(*)=1 from public.visura_p3_verif_lineas),'pendiente borra la marca');

-- Una marca antigua de la cola sin red no pisa una más reciente.
select public.visura_p3_verif_marcar('COR_01_COR','LP26-60001',repeat('a',64),1,'ok',null,'',now()-interval '1 hour');
select test.assert((select estado='incident' from public.visura_p3_verif_lineas where linea=1),'una marca antigua no pisa la nueva');

-- Datos inválidos.
do $$begin perform public.visura_p3_verif_marcar('COR_01_COR','XX',repeat('a',64),0,'ok');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_p3_verif_marcar('COR_01_COR','LP26-60001',repeat('a',64),0,'incident');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_p3_verif_marcar('COR_01_COR','LP26-60001',repeat('a',64),0,'raro');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_p3_verif_cerrar('COR_01_COR','LP26-60002',repeat('a',64));raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;

-- Cierre: queda para todos y bloquea nuevas marcas.
select public.visura_p3_verif_marcar('COR_01_COR','LP26-60001',repeat('a',64),0,'ok');
select public.visura_p3_verif_cerrar('COR_01_COR','LP26-60001',repeat('a',64),true);
select public.visura_p3_verif_cerrar('COR_01_COR','LP26-60001',repeat('a',64),true);
select test.assert((select count(*)=1 and bool_and(incidencias_aceptadas) from public.visura_p3_verif_cierres),'cierre único');
do $$begin perform public.visura_p3_verif_marcar('COR_01_COR','LP26-60001',repeat('a',64),2,'ok');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;

-- Escritura directa prohibida.
do $$begin insert into public.visura_p3_verif_lineas(almacen,codigo,pdf_hash,linea,estado,actor_id) values('COR_01_COR','LP26-60009',repeat('a',64),0,'ok','00000000-0000-0000-0000-000000000003');raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
do $$begin delete from public.visura_p3_verif_cierres;raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;

-- Otro almacén: ni ve ni marca.
reset role;
insert into public.kontrola_usuario_almacenes(usuario_id,almacen,activo)
values ('00000000-0000-0000-0000-000000000004','COR_02_NAR',true) on conflict do nothing;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
select test.assert((select count(*)=0 from public.visura_p3_verif_lineas),'otro almacén no ve la verificación');
do $$begin perform public.visura_p3_verif_marcar('COR_01_COR','LP26-60003',repeat('a',64),0,'ok');raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;

-- Sin sesión.
select set_config('request.jwt.claim.sub','',false);
do $$begin perform public.visura_p3_verif_marcar('COR_01_COR','LP26-60003',repeat('a',64),0,'ok');raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;
reset role;
set role anon;
do $$begin perform public.visura_p3_verif_marcar('COR_01_COR','LP26-60003',repeat('a',64),0,'ok');raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
reset role;
select 'VISURA_P3_VERIFICACION_OK';
