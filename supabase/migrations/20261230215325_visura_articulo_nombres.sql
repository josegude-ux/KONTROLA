-- Aplicada en Supabase control-cargas-movil el 30/12/2026 con el OK de Jose
-- (supabase_migrations.schema_migrations, versión 20261230215325, nombre visura_articulo_nombres).
-- NO volver a aplicar en producción.
-- VISURA PREPARA · Nombre que Jose escribe para cada artículo; es el que se ve al revisar una carga.
-- Lo ve cualquier usuario con acceso al almacén; solo el administrador lo cambia.
-- Tabla y función NUEVAS: no cambia tablas, políticas ni funciones existentes, ni la descripción del ERP.
begin;

create table public.visura_articulo_nombres (
 almacen text not null references public.kontrola_almacenes(codigo),
 sku text not null check (sku ~ '^[A-Z0-9][A-Z0-9._/-]{0,39}$'),
 nombre text not null check (nombre=btrim(nombre) and length(nombre) between 2 and 80),
 actualizado_por uuid references auth.users(id) on delete set null,
 actualizado_en timestamptz not null default clock_timestamp(),
 primary key (almacen,sku)
);
-- Dos artículos distintos no pueden llamarse igual: al revisar no se distinguirían.
create unique index visura_articulo_nombres_unico on public.visura_articulo_nombres (almacen,upper(nombre));

alter table public.visura_articulo_nombres enable row level security;
create policy visura_articulo_nombres_leer on public.visura_articulo_nombres for select to authenticated
 using (public.kontrola_puede_almacen(almacen));
revoke all on public.visura_articulo_nombres from public,anon,authenticated;
grant select on public.visura_articulo_nombres to authenticated;

-- Guarda el nombre de un artículo; vacío = vuelve al nombre del ERP.
create function public.visura_nombre_articulo_guardar(p_almacen text,p_sku text,p_nombre text)
returns text
language plpgsql security definer set search_path=''
as $fn$
declare v_sku text:=upper(btrim(coalesce(p_sku,''))); v_nombre text:=btrim(regexp_replace(coalesce(p_nombre,''),'\s+',' ','g')); v_otro text;
begin
 if auth.uid() is null or not public.kontrola_es_administrador() then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if v_sku !~ '^[A-Z0-9][A-Z0-9._/-]{0,39}$' then raise exception 'ARTICULO_INVALIDO' using errcode='22023'; end if;
 if v_nombre='' then
  delete from public.visura_articulo_nombres where almacen=p_almacen and sku=v_sku;
  return null;
 end if;
 if length(v_nombre) not between 2 and 80 then raise exception 'NOMBRE_INVALIDO' using errcode='22023'; end if;
 select n.sku into v_otro from public.visura_articulo_nombres n where n.almacen=p_almacen and upper(n.nombre)=upper(v_nombre) and n.sku<>v_sku;
 if v_otro is not null then raise exception 'NOMBRE_REPETIDO %',v_otro using errcode='23505'; end if;
 insert into public.visura_articulo_nombres(almacen,sku,nombre,actualizado_por) values (p_almacen,v_sku,v_nombre,auth.uid())
 on conflict (almacen,sku) do update set nombre=excluded.nombre,actualizado_por=excluded.actualizado_por,actualizado_en=clock_timestamp();
 return v_nombre;
end;
$fn$;
revoke all on function public.visura_nombre_articulo_guardar(text,text,text) from public,anon;
grant execute on function public.visura_nombre_articulo_guardar(text,text,text) to authenticated;

commit;
