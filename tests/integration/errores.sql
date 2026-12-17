\set ON_ERROR_STOP on
-- Control de errores de preparación: registro que no se borra, anulación, preparador obligatorio e informe.
reset role;
insert into public.visura_p3_operarios(id,almacen,nombre) values
 ('20000000-0000-0000-0000-000000000001','COR_01_COR','PREP ERRORES'),
 ('20000000-0000-0000-0000-000000000002','COR_01_COR','PREP DOS');
insert into public.visura_p3_cargas(id,almacen,codigo,pdf_hash,estado,operario_id,operario_nombre,ruta,creado_por) values
 ('10000000-0000-0000-0000-000000000071','COR_01_COR','LP26-71001',repeat('c',64),'en_preparacion','20000000-0000-0000-0000-000000000001','PREP ERRORES','CORUÑA','00000000-0000-0000-0000-000000000001'),
 ('10000000-0000-0000-0000-000000000072','COR_01_COR','LP26-71002',repeat('d',64),'finalizada',null,null,'CORUÑA','00000000-0000-0000-0000-000000000001');
insert into public.kontrola_cargas(codigo,fecha,referencias,productos,documento_ruta,documento_hash,publicado_por,almacen,estado) values
 ('LP26-71001','2026-12-18',3,'[{"sku":"A","qty":11,"unit":"CAJA"},{"sku":"B","qty":2,"unit":"CAJA"},{"sku":"C","qty":0,"unit":"CAJA"}]',
  'documentos/LP26-71001/'||repeat('c',64)||'.pdf',repeat('c',64),'00000000-0000-0000-0000-000000000001','COR_01_COR','publicada');

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
-- Registrar: el preparador lo pone el servidor.
select public.visura_p3_verif_marcar('COR_01_COR','LP26-71001',repeat('c',64),0,'incident',10,'');
select public.visura_p3_error_registrar('COR_01_COR','LP26-71001',repeat('c',64),0,'A','ART A','CAJA',11,10,'falta','despiste','');
select test.assert((select preparador_nombre='PREP ERRORES' and tipo='falta' and not anulado from public.visura_p3_errores where codigo='LP26-71001' and linea=0),'error con preparador de la carga');
-- Corregir la línea (ok) no borra el error; volver a registrarlo lo actualiza sin duplicar.
select public.visura_p3_verif_marcar('COR_01_COR','LP26-71001',repeat('c',64),0,'ok');
select public.visura_p3_error_registrar('COR_01_COR','LP26-71001',repeat('c',64),0,'A','ART A','CAJA',11,9,'falta','lectura','');
select test.assert((select count(*)=1 and min(cantidad_encontrada)=9 from public.visura_p3_errores where codigo='LP26-71001'),'sin duplicados');
-- Sin existencias: se guarda pero no cuenta contra el preparador.
select public.visura_p3_error_registrar('COR_01_COR','LP26-71001',repeat('c',64),1,'B','ART B','CAJA',2,1,'falta','sin_existencias','');
select test.assert((select errores=1 and faltas=1 and sin_existencias=1 and lineas=2 and cargas=1 from public.visura_p3_informe_errores('COR_01_COR','2026-12-18','2026-12-18') where nombre='PREP ERRORES'),'informe: 1 error sobre 2 líneas');
-- Anular.
select test.assert(public.visura_p3_error_anular('COR_01_COR','LP26-71001',repeat('c',64),0),'anula');
select test.assert((select anulado and anulado_nombre is not null from public.visura_p3_errores where linea=0 and codigo='LP26-71001'),'queda quién anuló');
select test.assert((select errores=0 from public.visura_p3_informe_errores('COR_01_COR','2026-12-18','2026-12-18') where nombre='PREP ERRORES'),'anulado no cuenta');
-- Preparador obligatorio.
do $$begin perform public.visura_p3_error_registrar('COR_01_COR','LP26-71002',repeat('d',64),0,'A','','CAJA',5,4,'falta','','');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_p3_error_registrar('COR_01_COR','LP26-71001',repeat('c',64),0,'A','','CAJA',5,4,'raro','','');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
-- Asignar preparador a una controlada sin él; nunca cambia uno puesto.
select test.assert(public.visura_p3_asignar_preparador('COR_01_COR','LP26-71002',repeat('d',64),'20000000-0000-0000-0000-000000000002')='PREP DOS','asigna');
select test.assert((select operario_nombre='PREP DOS' from public.visura_p3_cargas where codigo='LP26-71002'),'queda asignado');
do $$begin perform public.visura_p3_asignar_preparador('COR_01_COR','LP26-71002',repeat('d',64),'20000000-0000-0000-0000-000000000001');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin perform public.visura_p3_asignar_preparador('COR_01_COR','LP26-71001',repeat('c',64),'20000000-0000-0000-0000-000000000002');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
select public.visura_p3_error_registrar('COR_01_COR','LP26-71002',repeat('d',64),0,'A','','CAJA',5,4,'falta','','');
-- Revisión cerrada: ya no se registra ni anula.
select public.visura_p3_verif_marcar('COR_01_COR','LP26-71001',repeat('c',64),1,'ok');
select public.visura_p3_verif_cerrar('COR_01_COR','LP26-71001',repeat('c',64),false);
do $$begin perform public.visura_p3_error_anular('COR_01_COR','LP26-71001',repeat('c',64),1);raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
-- Escritura directa prohibida.
do $$begin delete from public.visura_p3_errores;raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
do $$begin perform public.visura_p3_carga_de('COR_01_COR','LP26-71001',repeat('c',64));raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
reset role;
set role anon;
do $$begin perform public.visura_p3_error_registrar('COR_01_COR','LP26-71001',repeat('c',64),0,'A','','CAJA',5,4,'falta','','');raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
reset role;
select 'VISURA_P3_ERRORES_OK';
