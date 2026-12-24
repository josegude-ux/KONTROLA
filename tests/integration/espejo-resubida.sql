\set ON_ERROR_STOP on
-- Una carga publicada que se vuelve a subir con otro PDF recibe su fila de tiempos sin tocar la anterior.
-- Usa LP26-71001 (creada en errores.sql).
reset role;
create temp table antes as select * from public.visura_p3_cargas where codigo='LP26-71001';
select test.assert((select count(*)=1 from public.kontrola_cargas where codigo='LP26-71001'),'carga de partida');
begin;
update public.kontrola_cargas set documento_hash=repeat('9',64) where codigo='LP26-71001';
select test.assert((select count(*)=1 from public.visura_p3_cargas where codigo='LP26-71001' and pdf_hash=repeat('9',64) and estado='sin_iniciar'),'fila nueva al volver a subir');
select test.assert(not exists(select * from antes except select * from public.visura_p3_cargas),'la fila anterior no cambia');
update public.kontrola_cargas set documento_hash=repeat('9',64) where codigo='LP26-71001';
select test.assert((select count(*)=1 from public.visura_p3_cargas where codigo='LP26-71001' and pdf_hash=repeat('9',64)),'no se duplica');
rollback;
\echo VISURA_P3_ESPEJO_RESUBIDA_OK
