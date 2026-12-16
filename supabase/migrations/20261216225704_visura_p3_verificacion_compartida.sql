-- VISURA PREPARA · Control de Cargas: verificación física compartida entre dispositivos.
-- Aplicada en Supabase control-cargas-movil el 16/12/2026 con el OK de Jose
-- (supabase_migrations.schema_migrations, versión 20261216225704, nombre visura_p3_verificacion_compartida).
-- NO volver a aplicar en producción.
-- Guarda, por carga (código + huella del PDF) y por línea de la hoja, si el artículo está
-- comprobado o con incidencia de cantidad, y el cierre de la revisión. Así todos los móviles
-- del almacén ven el mismo avance. Gana el último cambio que llega al servidor.
-- Tablas y funciones NUEVAS: no cambia tablas, políticas ni funciones existentes.
begin;

create table public.visura_p3_verif_lineas (
 almacen text not null references public.kontrola_almacenes(codigo),
 codigo text not null check (codigo ~ '^LP[0-9]{2}-[0-9]{4,6}$'),
 pdf_hash text not null check (pdf_hash ~ '^[a-f0-9]{64}$'),
 linea integer not null check (linea between 0 and 4999),
 estado text not null check (estado in ('ok','incident')),
 cantidad numeric(14,3) check (cantidad is null or (cantidad>=0 and cantidad<=100000)),
 nota text not null default '' check (length(nota)<=1000),
 actor_id uuid not null references auth.users(id),
 actor_nombre text not null default '',
 en timestamptz not null default clock_timestamp(),
 primary key (almacen,codigo,pdf_hash,linea),
 constraint visura_p3_verif_incidencia check ((estado='incident')=(cantidad is not null))
);
create index visura_p3_verif_lineas_en on public.visura_p3_verif_lineas (almacen,en);

create table public.visura_p3_verif_cierres (
 almacen text not null references public.kontrola_almacenes(codigo),
 codigo text not null check (codigo ~ '^LP[0-9]{2}-[0-9]{4,6}$'),
 pdf_hash text not null check (pdf_hash ~ '^[a-f0-9]{64}$'),
 incidencias_aceptadas boolean not null default false,
 actor_id uuid not null references auth.users(id),
 actor_nombre text not null default '',
 en timestamptz not null default clock_timestamp(),
 primary key (almacen,codigo,pdf_hash)
);

alter table public.visura_p3_verif_lineas enable row level security;
alter table public.visura_p3_verif_cierres enable row level security;
create policy visura_p3_verif_lineas_read on public.visura_p3_verif_lineas for select to authenticated
 using (public.kontrola_puede_almacen(almacen));
create policy visura_p3_verif_cierres_read on public.visura_p3_verif_cierres for select to authenticated
 using (public.kontrola_puede_almacen(almacen));
revoke all on public.visura_p3_verif_lineas,public.visura_p3_verif_cierres from public,anon,authenticated;
grant select on public.visura_p3_verif_lineas,public.visura_p3_verif_cierres to authenticated;

-- Marca una línea: 'ok', 'incident' (con cantidad encontrada) o 'pending' (borra la marca).
-- p_en es la hora del aparato (cola sin red): si es más antigua que la marca guardada, no la pisa.
create function public.visura_p3_verif_marcar(
 p_almacen text,p_codigo text,p_pdf_hash text,p_linea integer,p_estado text,
 p_cantidad numeric default null,p_nota text default '',p_en timestamptz default null)
returns boolean
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); v_nombre text; v_en timestamptz:=p_en; v_prev timestamptz;
begin
 if v_actor is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if p_codigo is null or p_codigo !~ '^LP[0-9]{2}-[0-9]{4,6}$' or p_pdf_hash is null or p_pdf_hash !~ '^[a-f0-9]{64}$'
   or p_linea is null or p_linea<0 or p_linea>4999 or p_estado is null or p_estado not in ('ok','incident','pending')
   or (p_estado='incident' and (p_cantidad is null or p_cantidad<0 or p_cantidad>100000))
   or length(coalesce(p_nota,''))>1000 then
  raise exception 'VERIFICACION_INVALIDA' using errcode='22023';
 end if;
 if exists(select 1 from public.visura_p3_verif_cierres c where c.almacen=p_almacen and c.codigo=p_codigo and c.pdf_hash=p_pdf_hash) then
  raise exception 'REVISION_CERRADA' using errcode='22023';
 end if;
 if v_en is null or v_en>clock_timestamp() or v_en<clock_timestamp()-interval '14 days' then v_en:=clock_timestamp(); end if;
 perform pg_advisory_xact_lock(hashtextextended('VISURA_P3_VERIF/'||p_almacen||'/'||p_codigo||'/'||p_pdf_hash,0));
 select l.en into v_prev from public.visura_p3_verif_lineas l
  where l.almacen=p_almacen and l.codigo=p_codigo and l.pdf_hash=p_pdf_hash and l.linea=p_linea;
 if v_prev is not null and v_prev>v_en then return false; end if;
 select u.nombre into v_nombre from public.usuarios_app u where u.id=v_actor;
 if p_estado='pending' then
  delete from public.visura_p3_verif_lineas l
   where l.almacen=p_almacen and l.codigo=p_codigo and l.pdf_hash=p_pdf_hash and l.linea=p_linea;
 else
  insert into public.visura_p3_verif_lineas as l (almacen,codigo,pdf_hash,linea,estado,cantidad,nota,actor_id,actor_nombre,en)
  values (p_almacen,p_codigo,p_pdf_hash,p_linea,p_estado,
    case when p_estado='incident' then p_cantidad end,
    case when p_estado='incident' then left(coalesce(p_nota,''),1000) else '' end,
    v_actor,coalesce(v_nombre,''),v_en)
  on conflict (almacen,codigo,pdf_hash,linea) do update set
    estado=excluded.estado,cantidad=excluded.cantidad,nota=excluded.nota,
    actor_id=excluded.actor_id,actor_nombre=excluded.actor_nombre,en=excluded.en;
 end if;
 return true;
end;
$fn$;
revoke all on function public.visura_p3_verif_marcar(text,text,text,integer,text,numeric,text,timestamptz) from public,anon;
grant execute on function public.visura_p3_verif_marcar(text,text,text,integer,text,numeric,text,timestamptz) to authenticated;

-- Cierra la revisión de una carga. La comprobación de que no quedan líneas pendientes la hace
-- la app con la hoja (el servidor no tiene el número de líneas). Repetir el cierre no cambia nada.
create function public.visura_p3_verif_cerrar(p_almacen text,p_codigo text,p_pdf_hash text,p_incidencias boolean default false)
returns timestamptz
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); v_nombre text; v_en timestamptz;
begin
 if v_actor is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if p_codigo is null or p_codigo !~ '^LP[0-9]{2}-[0-9]{4,6}$' or p_pdf_hash is null or p_pdf_hash !~ '^[a-f0-9]{64}$' then
  raise exception 'VERIFICACION_INVALIDA' using errcode='22023';
 end if;
 if not exists(select 1 from public.visura_p3_verif_lineas l where l.almacen=p_almacen and l.codigo=p_codigo and l.pdf_hash=p_pdf_hash) then
  raise exception 'SIN_LINEAS_COMPROBADAS' using errcode='22023';
 end if;
 select u.nombre into v_nombre from public.usuarios_app u where u.id=v_actor;
 insert into public.visura_p3_verif_cierres(almacen,codigo,pdf_hash,incidencias_aceptadas,actor_id,actor_nombre)
 values (p_almacen,p_codigo,p_pdf_hash,coalesce(p_incidencias,false),v_actor,coalesce(v_nombre,''))
 on conflict (almacen,codigo,pdf_hash) do nothing;
 select c.en into v_en from public.visura_p3_verif_cierres c where c.almacen=p_almacen and c.codigo=p_codigo and c.pdf_hash=p_pdf_hash;
 return v_en;
end;
$fn$;
revoke all on function public.visura_p3_verif_cerrar(text,text,text,boolean) from public,anon;
grant execute on function public.visura_p3_verif_cerrar(text,text,text,boolean) to authenticated;

commit;
