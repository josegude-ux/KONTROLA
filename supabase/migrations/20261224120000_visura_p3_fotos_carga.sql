-- VISURA PREPARA 0.3.136 · Fotos al revisar cargas (OK de Jose 24/12/2026: voluntarias, con aviso al
-- cerrar).
-- Aplicada en Supabase control-cargas-movil el 24/12/2026 por Jose, pegándola en el editor SQL. Por eso
-- NO figura en supabase_migrations.schema_migrations. NO volver a aplicar en producción.
-- Tabla, funciones y carpeta privada NUEVAS: no cambia tablas, políticas ni funciones existentes.
-- Cada foto se borra a los 14 días (Jose, 24/12/2026, 10:34).
--  * Foto de los palés (linea null) o de un artículo con error (linea + código del artículo).
--  * Va unida al número de carga: se conserva aunque la hoja se vuelva a subir con otro PDF.
--  * La hora y el autor los pone el servidor.
--  * Quien la hizo puede borrarla hasta que se cierra la revisión; responsable y administrador, siempre.
--  * El archivo solo se puede retirar con la API de Storage (Supabase no deja hacerlo por SQL): lo hace la
--    app al abrir Control de Cargas, y las políticas solo permiten retirar lo caducado o borrado.
begin;

create table public.visura_p3_fotos (
 id uuid primary key,
 almacen text not null references public.kontrola_almacenes(codigo),
 codigo text not null check (codigo ~ '^LP[0-9]{2}-[0-9]{4,6}$'),
 linea integer check (linea is null or linea between 0 and 4999),
 sku text not null default '' check (length(sku)<=60),
 descripcion text not null default '' check (length(descripcion)<=300),
 ruta text not null unique,
 creada_por uuid not null references auth.users(id),
 creada_nombre text not null default '',
 creada_en timestamptz not null default clock_timestamp(),
 subida_en timestamptz,
 caduca_en timestamptz not null default clock_timestamp()+interval '14 days',
 borrada_en timestamptz,
 borrada_por uuid references auth.users(id),
 borrada_nombre text,
 archivo_retirado boolean not null default false
);
create index visura_p3_fotos_codigo on public.visura_p3_fotos(almacen,codigo);
create index visura_p3_fotos_caduca on public.visura_p3_fotos(caduca_en) where not archivo_retirado;

alter table public.visura_p3_fotos enable row level security;
create policy visura_p3_fotos_read on public.visura_p3_fotos for select to authenticated
 using (public.kontrola_puede_almacen(almacen));
revoke all on public.visura_p3_fotos from public,anon,authenticated;
grant select on public.visura_p3_fotos to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('visura-fotos-carga','visura-fotos-carga',false,2097152,array['image/jpeg'])
on conflict(id) do nothing;

create policy visura_p3_foto_subir on storage.objects for insert to authenticated
 with check (
  bucket_id='visura-fotos-carga' and exists(
   select 1 from public.visura_p3_fotos f
   where f.ruta=objects.name and f.creada_por=(select auth.uid()) and f.subida_en is null and f.borrada_en is null));
create policy visura_p3_foto_ver on storage.objects for select to authenticated
 using (
  bucket_id='visura-fotos-carga' and exists(
   select 1 from public.visura_p3_fotos f
   where f.ruta=objects.name and public.kontrola_puede_almacen(f.almacen)));
create policy visura_p3_foto_retirar on storage.objects for delete to authenticated
 using (
  bucket_id='visura-fotos-carga' and exists(
   select 1 from public.visura_p3_fotos f
   where f.ruta=objects.name and public.kontrola_puede_almacen(f.almacen)
    and (f.borrada_en is not null or f.caduca_en<=now() or (f.subida_en is null and f.creada_en<now()-interval '1 day'))));

-- Reserva el sitio de una foto y devuelve su ruta. Se puede repetir con el mismo id (reintentos).
create function public.visura_p3_foto_reservar(p_id uuid,p_almacen text,p_codigo text,p_linea integer default null,p_sku text default '',p_descripcion text default '')
returns text
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); v_nombre text; v_prev public.visura_p3_fotos; v_ruta text;
begin
 if v_actor is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if p_id is null or p_codigo is null or p_codigo !~ '^LP[0-9]{2}-[0-9]{4,6}$' or p_linea<0 or p_linea>4999
   or length(coalesce(p_sku,''))>60 or length(coalesce(p_descripcion,''))>300 then
  raise exception 'FOTO_INVALIDA' using errcode='22023';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('VISURA_P3_FOTOS/'||p_almacen,784312));
 select * into v_prev from public.visura_p3_fotos where id=p_id;
 if found then
  if v_prev.creada_por<>v_actor or v_prev.codigo<>p_codigo or v_prev.almacen<>p_almacen or v_prev.borrada_en is not null then
   raise exception 'FOTO_INVALIDA' using errcode='22023';
  end if;
  return v_prev.ruta;
 end if;
 if not exists(select 1 from public.visura_p3_cargas c where c.almacen=p_almacen and c.codigo=p_codigo)
   and not exists(select 1 from public.kontrola_cargas k where k.almacen=p_almacen and k.codigo=p_codigo) then
  raise exception 'CARGA_NO_REGISTRADA' using errcode='22023';
 end if;
 if (select count(*) from public.visura_p3_fotos f where f.almacen=p_almacen and f.codigo=p_codigo and f.borrada_en is null
   and f.caduca_en>now() and (f.subida_en is not null or f.creada_en>now()-interval '1 hour'))>=12 then
  raise exception 'DEMASIADAS_FOTOS' using errcode='22023';
 end if;
 -- El espacio del servidor es común con los PDF de las cargas: las fotos nunca pasan de 400 MB.
 if (select coalesce(sum((o.metadata->>'size')::bigint),0) from storage.objects o where o.bucket_id='visura-fotos-carga')>400*1024*1024 then
  raise exception 'ESPACIO_FOTOS_LLENO' using errcode='22023';
 end if;
 select u.nombre into v_nombre from public.usuarios_app u where u.id=v_actor;
 v_ruta:=p_almacen||'/'||p_codigo||'/'||p_id::text||'.jpg';
 insert into public.visura_p3_fotos(id,almacen,codigo,linea,sku,descripcion,ruta,creada_por,creada_nombre)
 values(p_id,p_almacen,p_codigo,p_linea,coalesce(p_sku,''),coalesce(p_descripcion,''),v_ruta,v_actor,coalesce(v_nombre,''));
 return v_ruta;
end;
$fn$;
revoke all on function public.visura_p3_foto_reservar(uuid,text,text,integer,text,text) from public,anon;
grant execute on function public.visura_p3_foto_reservar(uuid,text,text,integer,text,text) to authenticated;

-- La foto solo cuenta cuando el archivo ha llegado de verdad.
create function public.visura_p3_foto_confirmar(p_id uuid)
returns void
language plpgsql security definer set search_path=''
as $fn$
declare v_foto public.visura_p3_fotos;
begin
 select * into v_foto from public.visura_p3_fotos where id=p_id for update;
 if auth.uid() is null or not found or v_foto.creada_por<>auth.uid() or not public.kontrola_puede_almacen(v_foto.almacen) then
  raise exception 'SIN_AUTORIZACION' using errcode='42501';
 end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='visura-fotos-carga' and o.name=v_foto.ruta) then
  raise exception 'FOTO_NO_SUBIDA' using errcode='22023';
 end if;
 update public.visura_p3_fotos set subida_en=clock_timestamp() where id=p_id and subida_en is null;
end;
$fn$;
revoke all on function public.visura_p3_foto_confirmar(uuid) from public,anon;
grant execute on function public.visura_p3_foto_confirmar(uuid) to authenticated;

create function public.visura_p3_foto_borrar(p_id uuid)
returns void
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); v_foto public.visura_p3_fotos; v_nombre text;
begin
 select * into v_foto from public.visura_p3_fotos where id=p_id for update;
 if v_actor is null or not found or not public.kontrola_puede_almacen(v_foto.almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if not public.visura_inc_puede_revisar() then
  if v_foto.creada_por<>v_actor then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
  if exists(select 1 from public.visura_p3_verif_cierres c where c.almacen=v_foto.almacen and c.codigo=v_foto.codigo) then
   raise exception 'REVISION_CERRADA' using errcode='22023';
  end if;
 end if;
 select u.nombre into v_nombre from public.usuarios_app u where u.id=v_actor;
 update public.visura_p3_fotos set borrada_en=clock_timestamp(),borrada_por=v_actor,borrada_nombre=coalesce(v_nombre,'')
 where id=p_id and borrada_en is null;
end;
$fn$;
revoke all on function public.visura_p3_foto_borrar(uuid) from public,anon;
grant execute on function public.visura_p3_foto_borrar(uuid) to authenticated;

-- Tras retirar los archivos: quita las fichas caducadas SOLO si su archivo ya no existe.
create function public.visura_p3_fotos_limpiar(p_almacen text)
returns integer
language plpgsql security definer set search_path=''
as $fn$
declare v_n integer;
begin
 if auth.uid() is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 update public.visura_p3_fotos f set archivo_retirado=true
 where f.almacen=p_almacen and f.borrada_en is not null and not f.archivo_retirado
  and not exists(select 1 from storage.objects o where o.bucket_id='visura-fotos-carga' and o.name=f.ruta);
 delete from public.visura_p3_fotos f
 where f.almacen=p_almacen and (f.caduca_en<=now() or (f.subida_en is null and f.creada_en<now()-interval '1 day'))
  and not exists(select 1 from storage.objects o where o.bucket_id='visura-fotos-carga' and o.name=f.ruta);
 get diagnostics v_n=row_count;
 return v_n;
end;
$fn$;
revoke all on function public.visura_p3_fotos_limpiar(text) from public,anon;
grant execute on function public.visura_p3_fotos_limpiar(text) to authenticated;

commit;
