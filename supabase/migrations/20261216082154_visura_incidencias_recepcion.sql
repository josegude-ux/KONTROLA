-- VISURA PREPARA · Control de incidencias al volver el camión del reparto.
-- Aplicada en Supabase control-cargas-movil el 16/12/2026 con el OK de Jose
-- (supabase_migrations.schema_migrations, versión 20261216082154, nombre visura_incidencias_recepcion).
-- NO volver a aplicar en producción.
-- Todo es NUEVO: una tabla, funciones y una carpeta privada de fotos.
-- No cambia ninguna tabla, política ni función existente.
--
-- Reglas (decididas por Jose el 16/12/2026):
--  * Cada incidencia va unida a una carga del panel (visura_p3_cargas) con la preparación finalizada.
--  * Operario: solo anota (y ve lo que él mismo ha anotado para no repetirlo).
--  * Responsable y administrador: ven todas y las revisan (cada cambio queda en el historial).
--  * Sin Business Central: las cantidades de referencia son las de la propia carga.
--  * Separado de kontrola_incidencias (diferencias de la verificación de preparación).
begin;

create function public.visura_inc_puede_revisar()
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(
  select 1 from public.usuarios_app u
  where u.id=(select auth.uid()) and u.activo=true and u.rol in ('responsable','administrador')
 );
$$;
revoke all on function public.visura_inc_puede_revisar() from public,anon;
grant execute on function public.visura_inc_puede_revisar() to authenticated;

create table public.visura_inc_incidencias (
 id uuid primary key default gen_random_uuid(),
 operation_id uuid not null unique,
 carga_id uuid not null references public.visura_p3_cargas(id),
 almacen text not null references public.kontrola_almacenes(codigo),
 codigo text not null check (codigo ~ '^LP[0-9]{2}-[0-9]{4,6}$'),
 tipo text not null check (tipo in ('falta','cambiado','sobrante','rotura')),
 producto_sku text not null check (length(btrim(producto_sku)) between 1 and 60),
 producto_descripcion text not null default '' check (length(producto_descripcion)<=200),
 erroneo_sku text check (erroneo_sku is null or length(btrim(erroneo_sku)) between 1 and 60),
 erroneo_descripcion text check (erroneo_descripcion is null or length(erroneo_descripcion)<=200),
 cantidad_preparada numeric(14,3) check (cantidad_preparada is null or (cantidad_preparada>=0 and cantidad_preparada<=100000)),
 cantidad_recibida numeric(14,3) check (cantidad_recibida is null or (cantidad_recibida>=0 and cantidad_recibida<=100000)),
 cantidad numeric(14,3) not null check (cantidad>0 and cantidad<=100000),
 unidad text not null default '' check (length(unidad)<=20),
 comentario text not null default '' check (length(comentario)<=500),
 foto_ruta text,
 anotado_por uuid not null references auth.users(id),
 anotado_nombre text not null,
 anotado_en timestamptz not null default clock_timestamp(),
 estado text not null default 'pendiente' check (estado in ('pendiente','revisada')),
 resultado text check (resultado is null or resultado in ('falto_almacen','error_preparacion','error_reparto','otro')),
 revision_comentario text not null default '' check (length(revision_comentario)<=500),
 revisado_por uuid references auth.users(id),
 revisado_nombre text,
 revisado_en timestamptz,
 constraint visura_inc_cambiado check ((tipo='cambiado')=(erroneo_sku is not null)),
 constraint visura_inc_diferencia check (
  tipo not in ('falta','sobrante') or (cantidad_preparada is not null and cantidad_recibida is not null
   and cantidad=abs(cantidad_preparada-cantidad_recibida)
   and ((tipo='falta' and cantidad_recibida<cantidad_preparada) or (tipo='sobrante' and cantidad_recibida>cantidad_preparada)))),
 constraint visura_inc_foto_solo_rotura check (foto_ruta is null or tipo='rotura'),
 constraint visura_inc_revision check (
  (estado='pendiente' and resultado is null and revisado_por is null)
  or (estado='revisada' and resultado is not null and revisado_por is not null and revisado_en is not null))
);
create index visura_inc_por_carga on public.visura_inc_incidencias(carga_id,anotado_en);
create index visura_inc_por_fecha on public.visura_inc_incidencias(almacen,anotado_en);

alter table public.visura_inc_incidencias enable row level security;
create policy visura_inc_lectura on public.visura_inc_incidencias for select to authenticated
 using (public.kontrola_puede_almacen(almacen)
   and (public.visura_inc_puede_revisar() or anotado_por=(select auth.uid())));
revoke all on public.visura_inc_incidencias from public,anon,authenticated;
grant select on public.visura_inc_incidencias to authenticated;

-- Historial: quién anotó, añadió foto o cambió la revisión, y cuándo.
create table public.visura_inc_eventos (
 id bigint generated always as identity primary key,
 incidencia_id uuid not null references public.visura_inc_incidencias(id),
 almacen text not null references public.kontrola_almacenes(codigo),
 accion text not null check (accion in ('anotada','foto','revision')),
 estado text check (estado is null or estado in ('pendiente','revisada')),
 resultado text,
 comentario text not null default '',
 actor_id uuid not null references auth.users(id),
 actor_nombre text not null,
 en timestamptz not null default clock_timestamp()
);
create index visura_inc_eventos_incidencia on public.visura_inc_eventos(incidencia_id,id);
alter table public.visura_inc_eventos enable row level security;
create policy visura_inc_eventos_lectura on public.visura_inc_eventos for select to authenticated
 using (public.kontrola_puede_almacen(almacen) and public.visura_inc_puede_revisar());
revoke all on public.visura_inc_eventos from public,anon,authenticated;
grant select on public.visura_inc_eventos to authenticated;

-- Anotar una incidencia. operation_id evita duplicados si el móvil reintenta.
-- p_preparada: cantidad que figura en la carga para ese producto (null si no está en la carga).
-- p_cantidad: en falta/sobrante es la cantidad RECIBIDA (la diferencia la calcula el servidor);
--             en cambiado/rotura es la cantidad afectada.
create function public.visura_inc_anotar(
 p_operation_id uuid,p_carga_id uuid,p_tipo text,p_sku text,p_descripcion text,
 p_preparada numeric,p_cantidad numeric,p_unidad text,p_comentario text,p_erroneo_sku text,p_erroneo_descripcion text)
returns uuid
language plpgsql security definer set search_path=''
as $fn$
declare
 v_actor uuid:=auth.uid(); v_nombre text; v_carga public.visura_p3_cargas%rowtype; v_id uuid;
 v_sku text:=upper(btrim(coalesce(p_sku,''))); v_err text:=nullif(upper(btrim(coalesce(p_erroneo_sku,''))),'');
 v_dif boolean:=p_tipo in ('falta','sobrante'); v_prep numeric:=p_preparada; v_cant numeric;
begin
 select u.nombre into v_nombre from public.usuarios_app u
  where u.id=v_actor and u.activo and u.rol in ('operario','responsable','administrador');
 if v_actor is null or v_nombre is null then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 select id into v_id from public.visura_inc_incidencias where operation_id=p_operation_id;
 if v_id is not null then return v_id; end if;
 select * into v_carga from public.visura_p3_cargas where id=p_carga_id;
 if not found or not public.kontrola_puede_almacen(v_carga.almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if v_carga.estado<>'finalizada' then raise exception 'CARGA_NO_FINALIZADA' using errcode='22023'; end if;
 if p_tipo='sobrante' and v_prep is null then v_prep:=0; end if;
 v_cant:=case when v_dif then abs(v_prep-p_cantidad) else p_cantidad end;
 if p_operation_id is null or p_tipo is null or p_tipo not in ('falta','cambiado','sobrante','rotura')
  or v_sku='' or length(v_sku)>60 or p_cantidad is null or p_cantidad<0 or p_cantidad>100000
  or (v_prep is not null and (v_prep<0 or v_prep>100000))
  or (p_tipo='falta' and (v_prep is null or p_cantidad>=v_prep))
  or (p_tipo='sobrante' and p_cantidad<=v_prep)
  or (not v_dif and p_cantidad<=0)
  or (p_tipo='cambiado' and (v_err is null or v_err=v_sku))
  or length(coalesce(p_comentario,''))>500 then
  raise exception 'INCIDENCIA_INVALIDA' using errcode='22023';
 end if;
 insert into public.visura_inc_incidencias(operation_id,carga_id,almacen,codigo,tipo,producto_sku,producto_descripcion,
   erroneo_sku,erroneo_descripcion,cantidad_preparada,cantidad_recibida,cantidad,unidad,comentario,anotado_por,anotado_nombre)
 values (p_operation_id,v_carga.id,v_carga.almacen,v_carga.codigo,p_tipo,v_sku,left(btrim(coalesce(p_descripcion,'')),200),
   case when p_tipo='cambiado' then v_err end,
   case when p_tipo='cambiado' then left(btrim(coalesce(p_erroneo_descripcion,'')),200) end,
   v_prep,case when v_dif then p_cantidad end,v_cant,
   left(btrim(coalesce(p_unidad,'')),20),btrim(coalesce(p_comentario,'')),v_actor,v_nombre)
 returning id into v_id;
 insert into public.visura_inc_eventos(incidencia_id,almacen,accion,estado,actor_id,actor_nombre)
 values (v_id,v_carga.almacen,'anotada','pendiente',v_actor,v_nombre);
 return v_id;
end;
$fn$;
revoke all on function public.visura_inc_anotar(uuid,uuid,text,text,text,numeric,numeric,text,text,text,text) from public,anon;
grant execute on function public.visura_inc_anotar(uuid,uuid,text,text,text,numeric,numeric,text,text,text,text) to authenticated;

-- Fotos de roturas: carpeta privada. Ruta: <almacen>/<id incidencia>/<nombre>.jpg
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('visura-incidencias','visura-incidencias',false,8388608,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;

create policy visura_inc_foto_subir on storage.objects for insert to authenticated
 with check (
  bucket_id='visura-incidencias' and exists(
   select 1 from public.visura_inc_incidencias i
   where i.anotado_por=(select auth.uid()) and i.tipo='rotura' and i.foto_ruta is null
     and name like i.almacen||'/'||i.id::text||'/%'
  ));
create policy visura_inc_foto_ver on storage.objects for select to authenticated
 using (
  bucket_id='visura-incidencias' and exists(
   select 1 from public.visura_inc_incidencias i
   where i.foto_ruta=name and public.kontrola_puede_almacen(i.almacen)
     and (public.visura_inc_puede_revisar() or i.anotado_por=(select auth.uid()))
  ));

-- Guardar la ruta de la foto ya subida (solo quien anotó la rotura, una vez).
create function public.visura_inc_adjuntar_foto(p_id uuid,p_ruta text)
returns void
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); v_inc public.visura_inc_incidencias%rowtype;
begin
 select * into v_inc from public.visura_inc_incidencias where id=p_id for update;
 if v_actor is null or not found or v_inc.anotado_por<>v_actor then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if v_inc.tipo<>'rotura' or v_inc.foto_ruta is not null
  or p_ruta is null or p_ruta not like v_inc.almacen||'/'||v_inc.id::text||'/%'
  or not exists(select 1 from storage.objects o where o.bucket_id='visura-incidencias' and o.name=p_ruta) then
  raise exception 'FOTO_INVALIDA' using errcode='22023';
 end if;
 update public.visura_inc_incidencias set foto_ruta=p_ruta where id=p_id;
 insert into public.visura_inc_eventos(incidencia_id,almacen,accion,actor_id,actor_nombre)
 values (p_id,v_inc.almacen,'foto',v_actor,v_inc.anotado_nombre);
end;
$fn$;
revoke all on function public.visura_inc_adjuntar_foto(uuid,text) from public,anon;
grant execute on function public.visura_inc_adjuntar_foto(uuid,text) to authenticated;

-- Revisión por responsable o administrador.
create function public.visura_inc_revisar(p_id uuid,p_estado text,p_resultado text,p_comentario text)
returns void
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); v_nombre text; v_almacen text;
begin
 select u.nombre into v_nombre from public.usuarios_app u
  where u.id=v_actor and u.activo and u.rol in ('responsable','administrador');
 select almacen into v_almacen from public.visura_inc_incidencias where id=p_id for update;
 if v_actor is null or v_nombre is null or v_almacen is null or not public.kontrola_puede_almacen(v_almacen) then
  raise exception 'SIN_AUTORIZACION' using errcode='42501';
 end if;
 if p_estado not in ('pendiente','revisada')
  or (p_estado='revisada' and (p_resultado is null or p_resultado not in ('falto_almacen','error_preparacion','error_reparto','otro')))
  or length(coalesce(p_comentario,''))>500 then
  raise exception 'REVISION_INVALIDA' using errcode='22023';
 end if;
 if p_estado='pendiente' then
  update public.visura_inc_incidencias set estado='pendiente',resultado=null,revision_comentario=btrim(coalesce(p_comentario,'')),
   revisado_por=null,revisado_nombre=null,revisado_en=null where id=p_id;
 else
  update public.visura_inc_incidencias set estado='revisada',resultado=p_resultado,revision_comentario=btrim(coalesce(p_comentario,'')),
   revisado_por=v_actor,revisado_nombre=v_nombre,revisado_en=clock_timestamp() where id=p_id;
 end if;
 insert into public.visura_inc_eventos(incidencia_id,almacen,accion,estado,resultado,comentario,actor_id,actor_nombre)
 values (p_id,v_almacen,'revision',p_estado,case when p_estado='revisada' then p_resultado end,btrim(coalesce(p_comentario,'')),v_actor,v_nombre);
end;
$fn$;
revoke all on function public.visura_inc_revisar(uuid,text,text,text) from public,anon;
grant execute on function public.visura_inc_revisar(uuid,text,text,text) to authenticated;

-- Resumen con filtros para responsables (fecha de anotación en hora de España).
create function public.visura_inc_resumen(p_desde date,p_hasta date,p_preparador text,p_producto text,p_tipo text)
returns table(id uuid,codigo text,almacen text,tipo text,producto_sku text,producto_descripcion text,
 erroneo_sku text,erroneo_descripcion text,cantidad_preparada numeric,cantidad_recibida numeric,cantidad numeric,unidad text,comentario text,foto_ruta text,
 anotado_nombre text,anotado_en timestamptz,estado text,resultado text,revision_comentario text,
 revisado_nombre text,revisado_en timestamptz,preparador text,ruta text,matricula text)
language plpgsql stable security definer set search_path=''
as $fn$
begin
 if not public.visura_inc_puede_revisar() then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 return query
 select i.id,i.codigo,i.almacen,i.tipo,i.producto_sku,i.producto_descripcion,i.erroneo_sku,i.erroneo_descripcion,
  i.cantidad_preparada,i.cantidad_recibida,i.cantidad,i.unidad,i.comentario,i.foto_ruta,i.anotado_nombre,i.anotado_en,i.estado,i.resultado,i.revision_comentario,
  i.revisado_nombre,i.revisado_en,c.operario_nombre,c.ruta,c.matricula
 from public.visura_inc_incidencias i join public.visura_p3_cargas c on c.id=i.carga_id
 where public.kontrola_puede_almacen(i.almacen)
  and (p_desde is null or (i.anotado_en at time zone 'Europe/Madrid')::date>=p_desde)
  and (p_hasta is null or (i.anotado_en at time zone 'Europe/Madrid')::date<=p_hasta)
  and (nullif(btrim(p_preparador),'') is null or c.operario_nombre ilike '%'||btrim(p_preparador)||'%')
  and (nullif(btrim(p_producto),'') is null or i.producto_sku ilike '%'||btrim(p_producto)||'%'
       or i.producto_descripcion ilike '%'||btrim(p_producto)||'%' or i.erroneo_sku ilike '%'||btrim(p_producto)||'%'
       or i.erroneo_descripcion ilike '%'||btrim(p_producto)||'%')
  and (nullif(p_tipo,'') is null or i.tipo=p_tipo)
 order by i.anotado_en desc
 limit 1000;
end;
$fn$;
revoke all on function public.visura_inc_resumen(date,date,text,text,text) from public,anon;
grant execute on function public.visura_inc_resumen(date,date,text,text,text) to authenticated;

commit;
