\set ON_ERROR_STOP on
-- Ficha de artículo en Control de Cargas: ubicaciones y existencias del último inventario de INVENTA.
reset role;
insert into inventa.products(code,description,unit) values
 ('PRD0000085','ACEITE OLIVA VIRGEN EXTRA GRF 5L','GARRAFA'),('PRD0000999','SIN STOCK','CAJA');
insert into inventa.bc_import_batches(id,file_name,warehouse,status,created_at) values
 ('11111111-1111-1111-1111-111111111111','20261103-Diario.xlsx','COR_01_COR','committed','2026-11-18'),
 ('22222222-2222-2222-2222-222222222222','20261210-Diario.xlsx','COR_01_COR','committed','2026-12-10');
insert into inventa.bc_import_current(import_id) values ('22222222-2222-2222-2222-222222222222');
insert into inventa.bc_import_lines(import_id,row_number,product_code,description,unit,location_code,zone,lot,expiry_date,quantity) values
 ('11111111-1111-1111-1111-111111111111',1,'PRD0000085','ACEITE','GARRAFA','A01-P01','Z','L0','2026-01-01',99),
 ('22222222-2222-2222-2222-222222222222',1,'PRD0000085','ACEITE','GARRAFA','F28-P03','10-PAS-F','4010411','2027-01-23',8),
 ('22222222-2222-2222-2222-222222222222',2,'PRD0000085','ACEITE','GARRAFA','ROT01','10-EXTERIO','4001523','2024-10-10',6),
 ('22222222-2222-2222-2222-222222222222',3,'PRD0000085','ACEITE','GARRAFA','ROT01','10-EXTERIO','4006434','2025-12-18',12);
insert into public.kontrola_usuario_almacenes(usuario_id,almacen,activo)
values ('00000000-0000-0000-0000-000000000004','COR_02_NAR',true) on conflict do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select test.assert((select (f->>'total')::numeric=26 and jsonb_array_length(f->'lineas')=3
  and f->'lineas'->0->>'ubicacion'='F28-P03' and f->>'descripcion'='ACEITE OLIVA VIRGEN EXTRA GRF 5L'
  and f->'inventario'->>'archivo'='20261210-Diario.xlsx'
  from public.visura_ficha_articulo('COR_01_COR',' prd0000085 ') f),'usa solo el inventario actual');
select test.assert((select (f->>'total')::numeric=0 and jsonb_array_length(f->'lineas')=0 and f->>'descripcion'='SIN STOCK'
  from public.visura_ficha_articulo('COR_01_COR','PRD0000999') f),'artículo sin existencias');
do $$begin perform public.visura_ficha_articulo('COR_01_COR','PRD 1; drop');raise exception 'debía fallar';exception when sqlstate '22023' then null;end$$;

-- Las tablas de INVENTA siguen cerradas para PREPARA: solo se leen a través de la función.
do $$begin perform 1 from inventa.bc_import_lines;raise exception 'debía fallar';exception when insufficient_privilege then null;end$$;

-- Otro almacén y sin sesión: no.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
do $$begin perform public.visura_ficha_articulo('COR_01_COR','PRD0000085');raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;
select set_config('request.jwt.claim.sub','',false);
do $$begin perform public.visura_ficha_articulo('COR_01_COR','PRD0000085');raise exception 'debía fallar';exception when sqlstate '42501' then null;end$$;
reset role;
select 'VISURA_FICHA_ARTICULO_OK';
