\set ON_ERROR_STOP on
-- Fotos al revisar cargas: reservar, subir, confirmar, borrar, límites y caducidad a los 14 días.
-- Usa las cargas creadas en errores.sql (LP26-71001 cerrada, LP26-71002 abierta).
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select test.assert(public.visura_p3_foto_reservar('30000000-0000-0000-0000-000000000001','COR_01_COR','LP26-71002')='COR_01_COR/LP26-71002/30000000-0000-0000-0000-000000000001.jpg','ruta');
select public.visura_p3_foto_reservar('30000000-0000-0000-0000-000000000001','COR_01_COR','LP26-71002');
select test.assert((select count(*)=1 from public.visura_p3_fotos),'reintentar no duplica');
do $$begin perform public.visura_p3_foto_confirmar('30000000-0000-0000-0000-000000000001');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin insert into storage.objects(bucket_id,name) values('visura-fotos-carga','COR_01_COR/LP26-71002/otra.jpg');raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
insert into storage.objects(bucket_id,name) values('visura-fotos-carga','COR_01_COR/LP26-71002/30000000-0000-0000-0000-000000000001.jpg');
select public.visura_p3_foto_confirmar('30000000-0000-0000-0000-000000000001');
select test.assert((select subida_en is not null and creada_nombre<>'' and caduca_en between now()+interval '13 days' and now()+interval '15 days' from public.visura_p3_fotos),'confirmada, con autor y 14 días');
-- Una foto vigente no se puede retirar ni limpiar.
with d as (delete from storage.objects where bucket_id='visura-fotos-carga' returning 1) select test.assert((select count(*)=0 from d),'vigente protegida');
select test.assert(public.visura_p3_fotos_limpiar('COR_01_COR')=0,'no limpia vigentes');
do $$begin perform public.visura_p3_foto_reservar(gen_random_uuid(),'COR_01_COR','LP26-99999');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
do $$begin delete from public.visura_p3_fotos;raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
-- Otro usuario sin rol de revisión no la borra; quien la hizo sí, y entonces se puede retirar el archivo.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
do $$begin perform public.visura_p3_foto_borrar('30000000-0000-0000-0000-000000000001');raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select public.visura_p3_foto_borrar('30000000-0000-0000-0000-000000000001');
with d as (delete from storage.objects where bucket_id='visura-fotos-carga' returning 1) select test.assert((select count(*)=1 from d),'borrada se retira');
select public.visura_p3_fotos_limpiar('COR_01_COR');
select test.assert((select archivo_retirado and borrada_nombre<>'' from public.visura_p3_fotos),'queda quién la borró');
-- Revisión cerrada: quien la hizo ya no la borra; el administrador sí.
select public.visura_p3_foto_reservar('30000000-0000-0000-0000-000000000002','COR_01_COR','LP26-71001',0,'A','ART A');
do $$begin perform public.visura_p3_foto_borrar('30000000-0000-0000-0000-000000000002');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.visura_p3_foto_borrar('30000000-0000-0000-0000-000000000002');
-- Máximo 12 por carga.
select public.visura_p3_foto_reservar(gen_random_uuid(),'COR_01_COR','LP26-71002') from generate_series(1,12);
do $$begin perform public.visura_p3_foto_reservar(gen_random_uuid(),'COR_01_COR','LP26-71002');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
-- Caducidad: la ficha no desaparece hasta que se ha retirado el archivo.
reset role;
insert into storage.objects(bucket_id,name) select 'visura-fotos-carga',ruta from public.visura_p3_fotos where codigo='LP26-71002' and borrada_en is null;
update public.visura_p3_fotos set subida_en=now(),caduca_en=now()-interval '1 minute' where codigo='LP26-71002' and borrada_en is null;
set role authenticated;
select test.assert(public.visura_p3_fotos_limpiar('COR_01_COR')=0,'con archivo no se quita la ficha');
with d as (delete from storage.objects where bucket_id='visura-fotos-carga' returning 1) select test.assert((select count(*)=12 from d),'caducadas se retiran');
select test.assert(public.visura_p3_fotos_limpiar('COR_01_COR')=12,'fichas caducadas fuera');
-- Tope de espacio.
reset role;
insert into storage.objects(bucket_id,name,metadata) values('visura-fotos-carga','relleno',jsonb_build_object('size',500*1024*1024));
set role authenticated;
do $$begin perform public.visura_p3_foto_reservar(gen_random_uuid(),'COR_01_COR','LP26-71002');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;
reset role;
delete from storage.objects where name='relleno';
set role anon;
do $$begin perform public.visura_p3_foto_reservar(gen_random_uuid(),'COR_01_COR','LP26-71002');raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;
reset role;
select 'VISURA_P3_FOTOS_OK';
