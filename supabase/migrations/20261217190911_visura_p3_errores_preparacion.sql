-- VISURA PREPARA 0.3.108 · Control de errores de preparación (OK de Jose 17/12/2026, 19:00).
-- Aplicada en Supabase control-cargas-movil el 17/12/2026 con el OK de Jose
-- (supabase_migrations.schema_migrations, versión 20261217190911, nombre visura_p3_errores_preparacion).
-- NO volver a aplicar en producción.
-- Cuando el controlador marca una línea en rojo (incidencia) en Control de Cargas, queda un
-- REGISTRO DE ERROR que no se borra aunque luego se corrija la carga. Sirve para saber qué
-- preparador se equivoca más y por qué (tipo de fallo y motivo).
-- Tabla y funciones NUEVAS. Lo único que toca de lo existente: visura_p3_asignar_preparador
-- rellena el preparador de una carga YA CONTROLADA que no lo tenía (nunca cambia uno puesto).
begin;

create table public.visura_p3_errores (
 id uuid primary key default gen_random_uuid(),
 almacen text not null references public.kontrola_almacenes(codigo),
 codigo text not null check (codigo ~ '^LP[0-9]{2}-[0-9]{4,6}$'),
 pdf_hash text not null check (pdf_hash ~ '^[a-f0-9]{64}$'),
 linea integer not null check (linea between 0 and 4999),
 sku text not null default '' check (length(sku)<=60),
 descripcion text not null default '' check (length(descripcion)<=300),
 unidad text not null default '' check (length(unidad)<=30),
 cantidad_pedida numeric(14,3) not null check (cantidad_pedida between 0 and 100000),
 cantidad_encontrada numeric(14,3) not null check (cantidad_encontrada between 0 and 100000),
 tipo text not null check (tipo in ('falta','sobra','cambiado','roto')),
 motivo text not null default '' check (motivo in ('','lectura','ubicacion','despiste','sin_existencias','otro')),
 nota text not null default '' check (length(nota)<=1000),
 preparador_id uuid references public.visura_p3_operarios(id),
 preparador_nombre text not null check (length(btrim(preparador_nombre)) between 1 and 120),
 controlador_id uuid not null references auth.users(id),
 controlador_nombre text not null default '',
 creado_en timestamptz not null default clock_timestamp(),
 actualizado_en timestamptz not null default clock_timestamp(),
 anulado boolean not null default false,
 anulado_por uuid references auth.users(id),
 anulado_nombre text,
 anulado_en timestamptz,
 unique (almacen,codigo,pdf_hash,linea)
);
create index visura_p3_errores_codigo on public.visura_p3_errores(almacen,codigo);

alter table public.visura_p3_errores enable row level security;
create policy visura_p3_errores_read on public.visura_p3_errores for select to authenticated
 using (public.kontrola_puede_almacen(almacen));
revoke all on public.visura_p3_errores from public,anon,authenticated;
grant select on public.visura_p3_errores to authenticated;

-- Carga del panel de la que sale el preparador: la de la misma huella; si no hay, la última del código.
create function public.visura_p3_carga_de(p_almacen text,p_codigo text,p_pdf_hash text)
returns public.visura_p3_cargas
language sql stable security definer set search_path=''
as $fn$
 select c.* from public.visura_p3_cargas c
 where c.almacen=p_almacen and c.codigo=p_codigo
 order by (c.pdf_hash=p_pdf_hash) desc,c.actualizado_en desc nulls last limit 1;
$fn$;
revoke all on function public.visura_p3_carga_de(text,text,text) from public,anon,authenticated;

-- Registra (o corrige) el error de una línea. El preparador lo pone el servidor: el de la carga.
-- Sin preparador no se puede registrar (PREPARADOR_OBLIGATORIO).
create function public.visura_p3_error_registrar(
 p_almacen text,p_codigo text,p_pdf_hash text,p_linea integer,
 p_sku text,p_descripcion text,p_unidad text,p_pedida numeric,p_encontrada numeric,
 p_tipo text,p_motivo text default '',p_nota text default '')
returns uuid
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); v_nombre text; v_carga public.visura_p3_cargas; v_id uuid;
begin
 if v_actor is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if p_codigo is null or p_codigo !~ '^LP[0-9]{2}-[0-9]{4,6}$' or p_pdf_hash is null or p_pdf_hash !~ '^[a-f0-9]{64}$'
   or p_linea is null or p_linea<0 or p_linea>4999
   or p_pedida is null or p_pedida<0 or p_pedida>100000 or p_encontrada is null or p_encontrada<0 or p_encontrada>100000
   or p_tipo is null or p_tipo not in ('falta','sobra','cambiado','roto')
   or coalesce(p_motivo,'') not in ('','lectura','ubicacion','despiste','sin_existencias','otro')
   or length(coalesce(p_nota,''))>1000 or length(coalesce(p_sku,''))>60
   or length(coalesce(p_descripcion,''))>300 or length(coalesce(p_unidad,''))>30 then
  raise exception 'ERROR_INVALIDO' using errcode='22023';
 end if;
 if exists(select 1 from public.visura_p3_verif_cierres c where c.almacen=p_almacen and c.codigo=p_codigo and c.pdf_hash=p_pdf_hash) then
  raise exception 'REVISION_CERRADA' using errcode='22023';
 end if;
 v_carga:=public.visura_p3_carga_de(p_almacen,p_codigo,p_pdf_hash);
 if v_carga.id is null or nullif(btrim(coalesce(v_carga.operario_nombre,'')),'') is null then
  raise exception 'PREPARADOR_OBLIGATORIO' using errcode='22023';
 end if;
 select u.nombre into v_nombre from public.usuarios_app u where u.id=v_actor;
 insert into public.visura_p3_errores as e(almacen,codigo,pdf_hash,linea,sku,descripcion,unidad,cantidad_pedida,cantidad_encontrada,
   tipo,motivo,nota,preparador_id,preparador_nombre,controlador_id,controlador_nombre)
 values (p_almacen,p_codigo,p_pdf_hash,p_linea,coalesce(p_sku,''),coalesce(p_descripcion,''),coalesce(p_unidad,''),p_pedida,p_encontrada,
   p_tipo,coalesce(p_motivo,''),coalesce(p_nota,''),v_carga.operario_id,btrim(v_carga.operario_nombre),v_actor,coalesce(v_nombre,''))
 on conflict (almacen,codigo,pdf_hash,linea) do update set
   sku=excluded.sku,descripcion=excluded.descripcion,unidad=excluded.unidad,
   cantidad_pedida=excluded.cantidad_pedida,cantidad_encontrada=excluded.cantidad_encontrada,
   tipo=excluded.tipo,motivo=excluded.motivo,nota=excluded.nota,
   preparador_id=excluded.preparador_id,preparador_nombre=excluded.preparador_nombre,
   controlador_id=excluded.controlador_id,controlador_nombre=excluded.controlador_nombre,
   actualizado_en=clock_timestamp(),anulado=false,anulado_por=null,anulado_nombre=null,anulado_en=null
 returning e.id into v_id;
 return v_id;
end;
$fn$;
revoke all on function public.visura_p3_error_registrar(text,text,text,integer,text,text,text,numeric,numeric,text,text,text) from public,anon;
grant execute on function public.visura_p3_error_registrar(text,text,text,integer,text,text,text,numeric,numeric,text,text,text) to authenticated;

-- Anula un error marcado por equivocación (solo con la revisión abierta). Queda quién y cuándo.
create function public.visura_p3_error_anular(p_almacen text,p_codigo text,p_pdf_hash text,p_linea integer)
returns boolean
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); v_nombre text;
begin
 if v_actor is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if p_codigo is null or p_codigo !~ '^LP[0-9]{2}-[0-9]{4,6}$' or p_pdf_hash is null or p_pdf_hash !~ '^[a-f0-9]{64}$'
   or p_linea is null or p_linea<0 or p_linea>4999 then
  raise exception 'ERROR_INVALIDO' using errcode='22023';
 end if;
 if exists(select 1 from public.visura_p3_verif_cierres c where c.almacen=p_almacen and c.codigo=p_codigo and c.pdf_hash=p_pdf_hash) then
  raise exception 'REVISION_CERRADA' using errcode='22023';
 end if;
 select u.nombre into v_nombre from public.usuarios_app u where u.id=v_actor;
 update public.visura_p3_errores set anulado=true,anulado_por=v_actor,anulado_nombre=coalesce(v_nombre,''),anulado_en=clock_timestamp()
 where almacen=p_almacen and codigo=p_codigo and pdf_hash=p_pdf_hash and linea=p_linea and not anulado;
 return found;
end;
$fn$;
revoke all on function public.visura_p3_error_anular(text,text,text,integer) from public,anon;
grant execute on function public.visura_p3_error_anular(text,text,text,integer) to authenticated;

-- Preparador obligatorio al verificar: una carga que se dio por controlada en el panel SIN
-- preparador puede recibirlo ahora. Solo si no tenía ninguno: nunca cambia uno ya puesto.
create function public.visura_p3_asignar_preparador(p_almacen text,p_codigo text,p_pdf_hash text,p_operario uuid)
returns text
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); v_carga public.visura_p3_cargas; v_nombre text;
begin
 if v_actor is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if p_codigo is null or p_codigo !~ '^LP[0-9]{2}-[0-9]{4,6}$' or p_pdf_hash is null or p_pdf_hash !~ '^[a-f0-9]{64}$' or p_operario is null then
  raise exception 'ERROR_INVALIDO' using errcode='22023';
 end if;
 select nombre into v_nombre from public.visura_p3_operarios where id=p_operario and almacen=p_almacen and activo;
 if not found then raise exception 'OPERARIO_NO_AUTORIZADO' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('VISURA_P3/'||p_almacen,784311));
 v_carga:=public.visura_p3_carga_de(p_almacen,p_codigo,p_pdf_hash);
 if v_carga.id is null then raise exception 'CARGA_NO_REGISTRADA' using errcode='22023'; end if;
 if nullif(btrim(coalesce(v_carga.operario_nombre,'')),'') is not null then
  if v_carga.operario_id=p_operario then return v_carga.operario_nombre; end if;
  raise exception 'YA_TIENE_PREPARADOR' using errcode='22023';
 end if;
 if v_carga.estado<>'finalizada' then raise exception 'USAR_INICIAR' using errcode='22023'; end if;
 update public.visura_p3_cargas set operario_id=p_operario,operario_nombre=v_nombre,
   revision=revision+1,actualizado_en=clock_timestamp() where id=v_carga.id;
 return v_nombre;
end;
$fn$;
revoke all on function public.visura_p3_asignar_preparador(text,text,text,uuid) from public,anon;
grant execute on function public.visura_p3_asignar_preparador(text,text,text,uuid) to authenticated;

-- Informe: por preparador, líneas CONTROLADAS (de cargas con verificación física) y errores.
-- Fecha = fecha de la carga (kontrola_cargas.fecha), igual que el informe de bultos. Solo Coruña.
-- Los errores con motivo «sin existencias» no cuentan contra el preparador: van aparte.
create function public.visura_p3_informe_errores(p_almacen text,p_desde date,p_hasta date,p_excluir text[] default '{}')
returns table(nombre text,cargas integer,lineas integer,errores integer,faltas integer,sobras integer,cambiados integer,rotos integer,sin_existencias integer)
language plpgsql stable security definer set search_path=''
as $fn$
begin
 if auth.uid() is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if p_desde is null or p_hasta is null or p_hasta<p_desde or p_hasta-p_desde>400 then raise exception 'PERIODO_INVALIDO' using errcode='22023'; end if;
 return query
 with prep as (
  select distinct on (p.codigo) p.codigo,p.operario_nombre,p.ruta
  from public.visura_p3_cargas p where p.almacen=p_almacen
  order by p.codigo,p.actualizado_en desc nulls last
 ), dia as (
  select distinct on (k.codigo) k.codigo,k.productos
  from public.kontrola_cargas k
  where k.almacen=p_almacen and k.fecha between p_desde and p_hasta
   and not (k.codigo = any(coalesce(p_excluir,'{}'::text[])))
  order by k.codigo,k.fecha desc
 ), controladas as (
  select d.codigo,coalesce(nullif(btrim(pr.operario_nombre),''),'') nombre,
   (select count(*) from jsonb_array_elements(case when jsonb_typeof(d.productos)='array' then d.productos else '[]'::jsonb end) x
     where (x->>'qty') ~ '^[0-9]+(\.[0-9]+)?$' and (x->>'qty')::numeric>0)::integer lineas
  from dia d left join prep pr on pr.codigo=d.codigo
  where upper(btrim(coalesce(pr.ruta,'')))<>'FERROL'
   and exists(select 1 from public.visura_p3_verif_lineas l where l.almacen=p_almacen and l.codigo=d.codigo)
 ), err as (
  select btrim(e.preparador_nombre) nombre,
   count(*) filter (where e.motivo<>'sin_existencias')::integer errores,
   count(*) filter (where e.motivo<>'sin_existencias' and e.tipo='falta')::integer faltas,
   count(*) filter (where e.motivo<>'sin_existencias' and e.tipo='sobra')::integer sobras,
   count(*) filter (where e.motivo<>'sin_existencias' and e.tipo='cambiado')::integer cambiados,
   count(*) filter (where e.motivo<>'sin_existencias' and e.tipo='roto')::integer rotos,
   count(*) filter (where e.motivo='sin_existencias')::integer sin_existencias
  from public.visura_p3_errores e
  join dia d on d.codigo=e.codigo
  left join prep pr on pr.codigo=e.codigo
  where e.almacen=p_almacen and not e.anulado and upper(btrim(coalesce(pr.ruta,'')))<>'FERROL'
  group by 1
 ), lin as (
  select c.nombre,count(*)::integer cargas,sum(c.lineas)::integer lineas from controladas c group by 1
 )
 select coalesce(l.nombre,e.nombre)::text,coalesce(l.cargas,0),coalesce(l.lineas,0),
  coalesce(e.errores,0),coalesce(e.faltas,0),coalesce(e.sobras,0),coalesce(e.cambiados,0),coalesce(e.rotos,0),coalesce(e.sin_existencias,0)
 from lin l full join err e on e.nombre=l.nombre;
end;
$fn$;
revoke all on function public.visura_p3_informe_errores(text,date,date,text[]) from public,anon;
grant execute on function public.visura_p3_informe_errores(text,date,date,text[]) to authenticated;

commit;
