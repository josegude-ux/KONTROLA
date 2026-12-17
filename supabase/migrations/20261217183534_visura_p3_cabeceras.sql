-- Aplicada en Supabase control-cargas-movil el 17/12/2026 con el OK de Jose
-- (supabase_migrations.schema_migrations, versión 20261217183534, nombre visura_p3_cabeceras).
-- NO volver a aplicar en producción.
-- VISURA PRUEBA_3 · Cabecera de cada hoja de carga (repartidor, acompañante y observaciones)
-- compartida entre móviles, para que la verificación física las muestre en todos.
-- Tabla y función NUEVAS: no cambia tablas, políticas ni funciones existentes.
begin;

create table public.visura_p3_cabeceras (
 almacen text not null references public.kontrola_almacenes(codigo),
 codigo text not null check (codigo ~ '^LP[0-9]{2}-[0-9]{4,6}$'),
 repartidor text not null default '' check (length(repartidor)<=200),
 acompanante text not null default '' check (length(acompanante)<=200),
 observaciones text not null default '' check (length(observaciones)<=1000),
 actualizado_por uuid not null references auth.users(id),
 actualizado_en timestamptz not null default clock_timestamp(),
 primary key (almacen,codigo)
);
create index visura_p3_cabeceras_actualizado on public.visura_p3_cabeceras (almacen,actualizado_en);

alter table public.visura_p3_cabeceras enable row level security;
create policy visura_p3_cabeceras_read on public.visura_p3_cabeceras for select to authenticated
 using (public.kontrola_puede_almacen(almacen));
revoke all on public.visura_p3_cabeceras from public,anon,authenticated;
grant select on public.visura_p3_cabeceras to authenticated;

-- Guarda varias cabeceras a la vez: [{codigo,repartidor,acompanante,observaciones}]. Gana la última.
create function public.visura_p3_guardar_cabeceras(p_almacen text,p_filas jsonb)
returns integer
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); v_n integer;
begin
 if v_actor is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if jsonb_typeof(p_filas) is distinct from 'array' or jsonb_array_length(p_filas) not between 1 and 200
    or exists(select 1 from jsonb_array_elements(p_filas) f where coalesce(f->>'codigo','') !~ '^LP[0-9]{2}-[0-9]{4,6}$'
      or length(coalesce(f->>'repartidor',''))>200 or length(coalesce(f->>'acompanante',''))>200 or length(coalesce(f->>'observaciones',''))>1000)
    or (select count(distinct f->>'codigo') from jsonb_array_elements(p_filas) f)<>jsonb_array_length(p_filas) then
  raise exception 'CABECERA_INVALIDA' using errcode='22023';
 end if;
 insert into public.visura_p3_cabeceras as c (almacen,codigo,repartidor,acompanante,observaciones,actualizado_por)
 select p_almacen,f->>'codigo',btrim(coalesce(f->>'repartidor','')),btrim(coalesce(f->>'acompanante','')),btrim(coalesce(f->>'observaciones','')),v_actor
  from jsonb_array_elements(p_filas) f
 on conflict (almacen,codigo) do update set
  repartidor=excluded.repartidor,acompanante=excluded.acompanante,observaciones=excluded.observaciones,
  actualizado_por=v_actor,actualizado_en=clock_timestamp()
 where (c.repartidor,c.acompanante,c.observaciones) is distinct from (excluded.repartidor,excluded.acompanante,excluded.observaciones);
 get diagnostics v_n=row_count;
 return v_n;
end;
$fn$;
revoke all on function public.visura_p3_guardar_cabeceras(text,jsonb) from public,anon;
grant execute on function public.visura_p3_guardar_cabeceras(text,jsonb) to authenticated;

commit;
