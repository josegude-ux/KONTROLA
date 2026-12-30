\set ON_ERROR_STOP on
-- Nombres de artículo escritos por el administrador.
reset role;
select id as admin from public.usuarios_app where rol='administrador' and activo limit 1 \gset
set role authenticated;
select set_config('request.jwt.claim.sub',:'admin',false);
select test.assert(public.visura_nombre_articulo_guardar('COR_01_COR',' prd0004185 ','  KAS LIMON   RETORNABLE 20CL ')='KAS LIMON RETORNABLE 20CL','guarda sin espacios de más');
select test.assert(public.visura_nombre_articulo_guardar('COR_01_COR','PRD0004185','KAS LIMON RETORNABLE')='KAS LIMON RETORNABLE','se puede corregir');
do $$begin perform public.visura_nombre_articulo_guardar('COR_01_COR','PRD0004186','Kas limon retornable');raise exception 'debía fallar';exception when unique_violation then null;end$$;
do $$begin perform public.visura_nombre_articulo_guardar('COR_01_COR','PRD0004186','x');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin insert into public.visura_articulo_nombres(almacen,sku,nombre) values('COR_01_COR','PRD1','DIRECTO');raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
-- Un operario lo ve, pero no lo cambia.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select test.assert((select nombre='KAS LIMON RETORNABLE' from public.visura_articulo_nombres where sku='PRD0004185'),'el operario ve el nombre');
do $$begin perform public.visura_nombre_articulo_guardar('COR_01_COR','PRD0004185','OTRO');raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;
select set_config('request.jwt.claim.sub','',false);
select test.assert((select count(*)=0 from public.visura_articulo_nombres),'sin sesión no se ve nada');
-- Vacío: vuelve al nombre del ERP.
select set_config('request.jwt.claim.sub',:'admin',false);
select test.assert(public.visura_nombre_articulo_guardar('COR_01_COR','PRD0004185','') is null,'vacío borra');
select test.assert((select count(*)=0 from public.visura_articulo_nombres),'borrado');
reset role;
select 'VISURA_NOMBRES_OK';
