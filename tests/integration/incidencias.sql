\set ON_ERROR_STOP on
-- Control de incidencias de recepción: anotar, ver, revisar, fotos, historial y resumen.
-- Sin Business Central: las cantidades de referencia salen de la propia carga.
reset role;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000005','responsable@example.test') on conflict do nothing;
insert into public.usuarios_app(id,nombre,rol) values ('00000000-0000-0000-0000-000000000005','Responsable Pruebas','responsable') on conflict do nothing;
insert into public.visura_p3_cargas(id,almacen,codigo,pdf_hash,estado,operario_nombre,ruta,matricula,creado_por) values
 ('10000000-0000-0000-0000-000000000001','COR_01_COR','LP26-50001',repeat('a',64),'finalizada','PREPARADOR UNO','Ruta 3','1234ABC','00000000-0000-0000-0000-000000000001'),
 ('10000000-0000-0000-0000-000000000002','COR_01_COR','LP26-50002',repeat('b',64),'en_preparacion',null,'Ruta 4','','00000000-0000-0000-0000-000000000001');

set role authenticated;
-- Operario de recepción: falta (12 preparadas, 10 recibidas), cambiado, rotura y sobrante fuera de carga.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.visura_inc_anotar('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','falta','prd0000439','AGUA 33CL',12,10,'CAJA','faltan 2',null,null);
select public.visura_inc_anotar('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','falta','prd0000439','AGUA 33CL',12,10,'CAJA','faltan 2',null,null);
select public.visura_inc_anotar('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','cambiado','PRD0000437','AGUA 1L',5,1,'CAJA','','PRD0000439','AGUA 33CL');
select public.visura_inc_anotar('30000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','rotura','PRD0000437','AGUA 1L',5,1,'CAJA','caja rota',null,null);
select public.visura_inc_anotar('30000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000001','sobrante','PRD0000999','OTRO',null,3,'UD','',null,null);
select test.assert((select count(*)=4 from public.visura_inc_incidencias),'el operario ve sus 4 incidencias, sin duplicados');
select test.assert((select anotado_nombre='Operario Verificador' and producto_sku='PRD0000439' and estado='pendiente'
  and cantidad_preparada=12 and cantidad_recibida=10 and cantidad=2 from public.visura_inc_incidencias where tipo='falta'),'falta: preparada, recibida y diferencia');
select test.assert((select cantidad_preparada=0 and cantidad_recibida=3 and cantidad=3 from public.visura_inc_incidencias where tipo='sobrante'),'sobrante de producto que no iba en la carga');
select test.assert((select cantidad=1 and cantidad_recibida is null from public.visura_inc_incidencias where tipo='rotura'),'rotura: cantidad afectada');

-- Validaciones.
do $$begin perform public.visura_inc_anotar(gen_random_uuid(),'10000000-0000-0000-0000-000000000002','falta','PRD1',null,5,1,'','',null,null);raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_inc_anotar(gen_random_uuid(),'10000000-0000-0000-0000-000000000001','cambiado','PRD1',null,null,1,'','',null,null);raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_inc_anotar(gen_random_uuid(),'10000000-0000-0000-0000-000000000001','falta','PRD1',null,5,5,'','',null,null);raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_inc_anotar(gen_random_uuid(),'10000000-0000-0000-0000-000000000001','falta','PRD1',null,null,1,'','',null,null);raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_inc_anotar(gen_random_uuid(),'10000000-0000-0000-0000-000000000001','sobrante','PRD1',null,5,4,'','',null,null);raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_inc_anotar(gen_random_uuid(),'10000000-0000-0000-0000-000000000001','rotura','PRD1',null,null,0,'','',null,null);raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_inc_anotar(gen_random_uuid(),'10000000-0000-0000-0000-000000000001','perdida','PRD1',null,null,1,'','',null,null);raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
select test.assert((select count(*)=0 from public.visura_inc_incidencias where producto_sku='PRD1'),'las validaciones no guardan nada');

-- Usuario de otro almacén: ni anota ni ve.
reset role;
insert into public.kontrola_usuario_almacenes(usuario_id,almacen,activo) values ('00000000-0000-0000-0000-000000000004','COR_02_NAR',true) on conflict do nothing;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
do $$begin perform public.visura_inc_anotar(gen_random_uuid(),'10000000-0000-0000-0000-000000000001','rotura','PRD1',null,null,1,'','',null,null);raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;
select test.assert((select count(*)=0 from public.visura_inc_incidencias),'otro almacén no ve nada');

-- Escritura directa prohibida; el operario no revisa, no ve historial ni resumen.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
do $$begin update public.visura_inc_incidencias set estado='revisada';raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
do $$begin delete from public.visura_inc_incidencias;raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
do $$begin insert into public.visura_inc_eventos(incidencia_id,almacen,accion,actor_id,actor_nombre) select id,almacen,'revision',anotado_por,'x' from public.visura_inc_incidencias limit 1;raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
do $$begin perform public.visura_inc_revisar((select id from public.visura_inc_incidencias where tipo='falta'),'revisada','otro','');raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;
do $$begin perform * from public.visura_inc_resumen(null,null,null,null,null);raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;
select test.assert((select count(*)=0 from public.visura_inc_eventos),'el operario no ve el historial');
-- Otro operario no ve lo anotado por su compañero.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select test.assert((select count(*)=0 from public.visura_inc_incidencias),'un operario solo ve lo que anota él');

-- Foto de la rotura: solo quien la anotó, solo en su carpeta, una vez.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
do $$
declare v_id uuid:=(select id from public.visura_inc_incidencias where tipo='rotura');
        v_falta uuid:=(select id from public.visura_inc_incidencias where tipo='falta');
begin
 insert into storage.objects(bucket_id,name) values ('visura-incidencias','COR_01_COR/'||v_id||'/foto.jpg');
 begin insert into storage.objects(bucket_id,name) values ('visura-incidencias','COR_01_COR/'||v_falta||'/foto.jpg');raise exception 'debía fallar';exception when insufficient_privilege then null;end;
 perform public.visura_inc_adjuntar_foto(v_id,'COR_01_COR/'||v_id||'/foto.jpg');
 begin perform public.visura_inc_adjuntar_foto(v_id,'COR_01_COR/'||v_id||'/foto.jpg');raise exception 'debía fallar';exception when sqlstate '22023' then null;end;
end$$;
select test.assert((select foto_ruta like 'COR_01_COR/%/foto.jpg' from public.visura_inc_incidencias where tipo='rotura'),'la foto queda unida a la rotura');

-- Responsable: ve todas, revisa, ve historial y resumen.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000005',false);
select test.assert((select count(*)=4 from public.visura_inc_incidencias),'el responsable ve todas');
select test.assert((select count(*)=1 from storage.objects where bucket_id='visura-incidencias'),'el responsable ve la foto');
select public.visura_inc_revisar((select id from public.visura_inc_incidencias where tipo='falta'),'revisada','error_preparacion','contado mal');
select test.assert((select estado='revisada' and resultado='error_preparacion' and revisado_nombre='Responsable Pruebas' from public.visura_inc_incidencias where tipo='falta'),'revisión guardada con nombre');
do $$begin perform public.visura_inc_revisar((select id from public.visura_inc_incidencias where tipo='falta'),'revisada',null,'');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
select public.visura_inc_revisar((select id from public.visura_inc_incidencias where tipo='rotura'),'revisada','otro','');
select public.visura_inc_revisar((select id from public.visura_inc_incidencias where tipo='rotura'),'pendiente',null,'vuelvo a mirarlo');
select test.assert((select estado='pendiente' and resultado is null and revisado_por is null from public.visura_inc_incidencias where tipo='rotura'),'se puede devolver a pendiente');
select test.assert((select string_agg(e.accion||':'||coalesce(e.estado,'')||':'||coalesce(e.resultado,''),',' order by e.id)
  ='anotada:pendiente:,foto::,revision:revisada:otro,revision:pendiente:'
  from public.visura_inc_eventos e join public.visura_inc_incidencias i on i.id=e.incidencia_id where i.tipo='rotura'),'historial completo de la rotura');
select test.assert((select count(*)=4 from public.visura_inc_resumen(null,null,null,null,null)),'resumen completo');
select test.assert((select count(*)=1 and min(preparador)='PREPARADOR UNO' and min(cantidad)=2 from public.visura_inc_resumen(null,null,'uno',null,'falta')),'filtro por preparador y tipo');
select test.assert((select count(*)=2 from public.visura_inc_resumen(null,null,null,'PRD0000439',null)),'filtro por producto (incluye el cambiado)');
select test.assert((select count(*)=0 from public.visura_inc_resumen('2000-01-01','2000-01-02',null,null,null)),'filtro por fecha');

-- Anónimo: nada.
reset role;
set role anon;
do $$begin perform public.visura_inc_anotar(gen_random_uuid(),'10000000-0000-0000-0000-000000000001','rotura','PRD1',null,null,1,'','',null,null);raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
reset role;
select 'VISURA_INCIDENCIAS_OK';
