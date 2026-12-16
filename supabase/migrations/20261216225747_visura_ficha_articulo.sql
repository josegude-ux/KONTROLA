-- Aplicada en Supabase control-cargas-movil el 16/12/2026 con el OK de Jose
-- (supabase_migrations.schema_migrations, versión 20261216225747, nombre visura_ficha_articulo).
-- NO volver a aplicar en producción.
-- VISURA PREPARA · Ficha de artículo en Control de Cargas (verificación).
-- Devuelve, SOLO EN LECTURA, dónde está un artículo y cuánto hay según el último
-- «Diario de inventario físico de almacén» del ERP subido en INVENTA (esquema inventa).
-- Es una foto del día en que se subió el diario, no stock en tiempo real.
-- Función NUEVA: no cambia tablas, políticas ni funciones existentes, ni de KONTROLA ni de INVENTA.
begin;

create function public.visura_ficha_articulo(p_almacen text,p_sku text)
returns jsonb
language plpgsql stable security definer set search_path=''
as $fn$
declare v_sku text:=upper(btrim(coalesce(p_sku,''))); v_import uuid; v_lote record; v_desc text; v_unidad text; v_lineas jsonb;
begin
 if auth.uid() is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if v_sku !~ '^[A-Z0-9][A-Z0-9._/-]{0,39}$' then raise exception 'ARTICULO_INVALIDO' using errcode='22023'; end if;

 select c.import_id into v_import from inventa.bc_import_current c limit 1;
 select b.id,b.file_name,b.created_at,b.warehouse into v_lote
  from inventa.bc_import_batches b where b.id=v_import and b.status='committed';
 select p.description,p.unit into v_desc,v_unidad from inventa.products p where upper(p.code)=v_sku;

 if v_lote.id is null or v_lote.warehouse is distinct from p_almacen then
  return jsonb_build_object('sku',v_sku,'descripcion',v_desc,'unidad',v_unidad,'inventario',null,'lineas','[]'::jsonb,'total',0);
 end if;

 select coalesce(jsonb_agg(jsonb_build_object(
   'ubicacion',l.location_code,'zona',l.zone,'lote',l.lot,'caducidad',l.expiry_date,
   'cantidad',l.quantity,'unidad',l.unit) order by l.location_code,l.expiry_date nulls last,l.lot),'[]'::jsonb),
   coalesce(v_desc,max(l.description)),coalesce(v_unidad,max(l.unit))
  into v_lineas,v_desc,v_unidad
  from inventa.bc_import_lines l where l.import_id=v_lote.id and upper(l.product_code)=v_sku;

 return jsonb_build_object('sku',v_sku,'descripcion',v_desc,'unidad',v_unidad,
  'inventario',jsonb_build_object('archivo',v_lote.file_name,'subido_en',v_lote.created_at),
  'lineas',v_lineas,
  'total',(select coalesce(sum((x->>'cantidad')::numeric),0) from jsonb_array_elements(v_lineas) x));
end;
$fn$;
revoke all on function public.visura_ficha_articulo(text,text) from public,anon;
grant execute on function public.visura_ficha_articulo(text,text) to authenticated;

commit;
