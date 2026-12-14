-- Copia del SQL ya aplicado en Supabase control-cargas-movil
-- (supabase_migrations.schema_migrations, versión 20261117014424,
--  nombre visura_p3_preparacion_independiente_20261117), leído en solo lectura el 14/12/2026.
-- Se añade al repositorio para que la carpeta de migraciones pueda reconstruir la base:
-- 20261211_visura_p3_espejo_cargas_publicadas.sql depende de public.visura_p3_cargas.
-- NO volver a aplicar en producción: ya está aplicada.

-- VISURA PRUEBA_3: tiempo de operario, aislado de kontrola_cargas y kontrola_preparaciones.
create table public.visura_p3_operarios (
 id uuid primary key default gen_random_uuid(),
 almacen text not null references public.kontrola_almacenes(codigo),
 nombre text not null check (length(btrim(nombre)) between 1 and 120),
 usuario_id uuid references public.usuarios_app(id),
 activo boolean not null default true,
 creado_en timestamptz not null default clock_timestamp()
);
create unique index visura_p3_operarios_nombre_unique on public.visura_p3_operarios (almacen,lower(nombre));
create table public.visura_p3_cargas (
 id uuid primary key default gen_random_uuid(),
 almacen text not null references public.kontrola_almacenes(codigo),
 codigo text not null check (codigo ~ '^LP[0-9]{2}-[0-9]{4,6}$'),
 pdf_hash text not null check (pdf_hash ~ '^[a-f0-9]{64}$'),
 peso_kg numeric(14,3) check (peso_kg is null or peso_kg>=0),
 visitas integer check (visitas is null or visitas>=0),
 referencias integer check (referencias is null or referencias>=0),
 ruta text, matricula text,
 estado text not null default 'sin_iniciar' check (estado in ('sin_iniciar','en_preparacion','finalizada')),
 operario_id uuid references public.visura_p3_operarios(id),
 operario_nombre text,
 inicio timestamptz, fin timestamptz,
 cierre_tipo text check (cierre_tipo is null or cierre_tipo in ('por_nueva_asignacion','por_reasignacion','por_control','por_turno')),
 revisar boolean not null default false,
 revision bigint not null default 1 check (revision>0),
 creado_por uuid not null references auth.users(id),
 creado_en timestamptz not null default clock_timestamp(),
 actualizado_en timestamptz not null default clock_timestamp(),
 unique (almacen,codigo,pdf_hash)
);
create index visura_p3_cargas_almacen_estado on public.visura_p3_cargas (almacen,estado);
create table public.visura_p3_sesiones (
 id uuid primary key default gen_random_uuid(),
 carga_id uuid not null references public.visura_p3_cargas(id),
 almacen text not null references public.kontrola_almacenes(codigo),
 operario_id uuid not null references public.visura_p3_operarios(id),
 inicio timestamptz not null,
 fin timestamptz,
 cierre_tipo text check (cierre_tipo is null or cierre_tipo in ('por_nueva_asignacion','por_reasignacion','por_control','por_turno')),
 creado_por uuid not null references auth.users(id),
 constraint visura_p3_sesiones_intervalo check (fin is null or fin>=inicio)
);
create unique index visura_p3_sesiones_carga_activa on public.visura_p3_sesiones(carga_id) where fin is null;
create unique index visura_p3_sesiones_operario_activo on public.visura_p3_sesiones(almacen,operario_id) where fin is null;
create table public.visura_p3_operaciones (
 operation_id uuid primary key,
 actor_id uuid not null references auth.users(id),
 almacen text not null references public.kontrola_almacenes(codigo),
 payload jsonb not null,
 result jsonb not null,
 creado_en timestamptz not null default clock_timestamp()
);
-- No change to policies, grants, data or functions of any existing table.
alter table public.visura_p3_operarios enable row level security;
alter table public.visura_p3_cargas enable row level security;
alter table public.visura_p3_sesiones enable row level security;
alter table public.visura_p3_operaciones enable row level security;
create policy visura_p3_operarios_read on public.visura_p3_operarios for select to authenticated
 using (public.kontrola_puede_almacen(almacen));
create policy visura_p3_cargas_read on public.visura_p3_cargas for select to authenticated
 using (public.kontrola_puede_almacen(almacen));
create policy visura_p3_sesiones_read on public.visura_p3_sesiones for select to authenticated
 using (public.kontrola_puede_almacen(almacen));
revoke all on public.visura_p3_operarios,public.visura_p3_cargas,public.visura_p3_sesiones,public.visura_p3_operaciones from public,anon,authenticated;
grant select on public.visura_p3_operarios,public.visura_p3_cargas,public.visura_p3_sesiones to authenticated;
-- Existing authorized Supabase users are reused as operator catalog records (new table only).
insert into public.visura_p3_operarios (almacen,nombre,usuario_id)
select a.codigo,btrim(u.nombre),u.id
from public.usuarios_app u
cross join public.kontrola_almacenes a
where u.activo and a.activo and length(btrim(u.nombre))>0
  and (u.rol='administrador' or exists(
    select 1 from public.kontrola_usuario_almacenes ua
    where ua.usuario_id=u.id and ua.almacen=a.codigo and ua.activo
  ))
on conflict do nothing;
create function public.visura_p3_crear_operario(p_almacen text,p_nombre text)
returns table(id uuid,nombre text)
language plpgsql security definer set search_path=''
as $fn$
declare v_nombre text:=btrim(coalesce(p_nombre,'')); v_id uuid;
begin
 if auth.uid() is null or not public.kontrola_es_administrador()
   or not public.kontrola_puede_almacen(p_almacen)
 then raise exception 'SIN_AUTORIZACION'; end if;
 if length(v_nombre)<1 or length(v_nombre)>120 then raise exception 'NOMBRE_INVALIDO'; end if;
 insert into public.visura_p3_operarios(almacen,nombre)
 values (p_almacen,v_nombre) on conflict do nothing returning visura_p3_operarios.id into v_id;
 if v_id is null then
   select o.id into v_id from public.visura_p3_operarios o
   where o.almacen=p_almacen and lower(o.nombre)=lower(v_nombre);
 end if;
 return query select o.id,o.nombre from public.visura_p3_operarios o where o.id=v_id;
end;
$fn$;
create function public.visura_p3_comando(
  p_operacion uuid,p_tipo text,p_almacen text,p_codigo text,p_pdf_hash text,
  p_operario uuid default null,p_datos jsonb default '{}'::jsonb,p_confirmar boolean default false
) returns jsonb
language plpgsql security definer set search_path=''
as $fn$
declare
 v_actor uuid := auth.uid();
 v_now timestamptz;
 v_payload jsonb;
 v_op public.visura_p3_operaciones%rowtype;
 v_carga public.visura_p3_cargas%rowtype;
 v_sesion public.visura_p3_sesiones%rowtype;
 v_anterior public.visura_p3_sesiones%rowtype;
 v_operario text;
 v_res jsonb;
begin
 if v_actor is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION'; end if;
 if p_operacion is null or p_tipo not in ('iniciar','controlada') or p_codigo !~ '^LP[0-9]{2}-[0-9]{4,6}$'
   or p_pdf_hash !~ '^[a-f0-9]{64}$' or p_datos is null or jsonb_typeof(p_datos)<>'object'
   or length(p_datos::text)>8192
 then raise exception 'COMANDO_INVALIDO'; end if;
 if p_tipo='iniciar' and p_operario is null then raise exception 'OPERARIO_OBLIGATORIO'; end if;
 v_payload:=jsonb_build_object('tipo',p_tipo,'almacen',p_almacen,'codigo',p_codigo,
   'hash',p_pdf_hash,'operario',p_operario,'datos',p_datos,'confirmar',coalesce(p_confirmar,false));
 -- A lock for this warehouse serializes old-load closure, reassignment and new start across phones.
 perform pg_advisory_xact_lock(hashtextextended('VISURA_P3/'||p_almacen,784311));
 select * into v_op from public.visura_p3_operaciones where operation_id=p_operacion;
 if found then
   if v_op.actor_id<>v_actor or v_op.payload<>v_payload then raise exception 'CONFLICTO_OPERACION'; end if;
   return v_op.result;
 end if;
 v_now:=clock_timestamp();
 select * into v_carga from public.visura_p3_cargas
 where almacen=p_almacen and codigo=p_codigo and pdf_hash=p_pdf_hash for update;
 if not found then
   if p_tipo<>'iniciar' then raise exception 'CARGA_NO_REGISTRADA'; end if;
   -- Do not duplicate exact central records or mutate existing operational tables.
   if exists(select 1 from public.kontrola_cargas
     where almacen=p_almacen and codigo=p_codigo and documento_hash=p_pdf_hash) then
     raise exception 'COINCIDE_CON_CARGA_CENTRAL; utilizar flujo operativo existente';
   end if;
   if p_datos ? 'peso' and jsonb_typeof(p_datos->'peso') not in ('number','null') then raise exception 'PESO_INVALIDO'; end if;
   if p_datos ? 'visitas' and jsonb_typeof(p_datos->'visitas') not in ('number','null') then raise exception 'VISITAS_INVALIDAS'; end if;
   if p_datos ? 'referencias' and jsonb_typeof(p_datos->'referencias') not in ('number','null') then raise exception 'REFERENCIAS_INVALIDAS'; end if;
   insert into public.visura_p3_cargas
    (almacen,codigo,pdf_hash,peso_kg,visitas,referencias,ruta,matricula,creado_por)
   values(p_almacen,p_codigo,p_pdf_hash,(p_datos->>'peso')::numeric,
     (p_datos->>'visitas')::integer,(p_datos->>'referencias')::integer,
     left(coalesce(p_datos->>'ruta',''),120),left(coalesce(p_datos->>'matricula',''),40),v_actor)
   returning * into v_carga;
 end if;
 if p_tipo='iniciar' then
   select nombre into v_operario from public.visura_p3_operarios
     where id=p_operario and almacen=p_almacen and activo;
   if not found then raise exception 'OPERARIO_NO_AUTORIZADO'; end if;
   if v_carga.estado='finalizada' then raise exception 'CARGA_FINALIZADA'; end if;
   select * into v_sesion from public.visura_p3_sesiones
     where carga_id=v_carga.id and fin is null for update;
   if found and v_sesion.operario_id<>p_operario and not p_confirmar then
      raise exception 'CONFIRMAR_REASIGNACION'; end if;
   if exists(select 1 from public.visura_p3_sesiones s
     where s.almacen=p_almacen and s.operario_id=p_operario and s.fin is null and s.carga_id<>v_carga.id)
     and not p_confirmar then raise exception 'CONFIRMAR_CIERRE_ANTERIOR'; end if;
   -- Beginning a new shift closes old-day unfinished sessions, marking them for review.
   for v_anterior in select * from public.visura_p3_sesiones s
     where s.almacen=p_almacen and s.fin is null
       and (s.inicio at time zone 'Europe/Madrid')::date < (v_now at time zone 'Europe/Madrid')::date
     for update
   loop
     update public.visura_p3_sesiones set fin=v_now,cierre_tipo='por_turno' where id=v_anterior.id;
     update public.visura_p3_cargas set estado='finalizada',fin=v_now,
       cierre_tipo='por_turno',revisar=true,revision=revision+1,actualizado_en=v_now
       where id=v_anterior.carga_id;
   end loop;
   select * into v_sesion from public.visura_p3_sesiones
     where carga_id=v_carga.id and fin is null for update;
   if found and v_sesion.operario_id=p_operario then
     null; -- Same active load; do not duplicate a session.
   else
     if found then
       update public.visura_p3_sesiones set fin=v_now,cierre_tipo='por_reasignacion' where id=v_sesion.id;
     end if;
     for v_anterior in select * from public.visura_p3_sesiones s
       where s.almacen=p_almacen and s.operario_id=p_operario and s.fin is null
         and s.carga_id<>v_carga.id for update
     loop
       update public.visura_p3_sesiones set fin=v_now,cierre_tipo='por_nueva_asignacion' where id=v_anterior.id;
       update public.visura_p3_cargas set estado='finalizada',fin=v_now,
          cierre_tipo='por_nueva_asignacion',revision=revision+1,actualizado_en=v_now
          where id=v_anterior.carga_id;
     end loop;
     insert into public.visura_p3_sesiones(carga_id,almacen,operario_id,inicio,creado_por)
     values(v_carga.id,p_almacen,p_operario,v_now,v_actor);
     update public.visura_p3_cargas set estado='en_preparacion',operario_id=p_operario,
       operario_nombre=v_operario,inicio=v_now,fin=null,cierre_tipo=null,
       revision=revision+1,actualizado_en=v_now where id=v_carga.id;
   end if;
 elsif p_tipo='controlada' then
   select * into v_sesion from public.visura_p3_sesiones
     where carga_id=v_carga.id and fin is null for update;
   if found then
     update public.visura_p3_sesiones set fin=v_now,cierre_tipo='por_control' where id=v_sesion.id;
   end if;
   if v_carga.estado<>'finalizada' then
     update public.visura_p3_cargas set estado='finalizada',fin=v_now,
       cierre_tipo='por_control',revision=revision+1,actualizado_en=v_now where id=v_carga.id;
   end if;
 end if;
 select * into v_carga from public.visura_p3_cargas where id=v_carga.id;
 v_res:=jsonb_build_object('id',v_carga.id,'codigo',v_carga.codigo,'pdf_hash',v_carga.pdf_hash,
   'almacen',v_carga.almacen,'estado',v_carga.estado,'operario_id',v_carga.operario_id,
   'operario_nombre',v_carga.operario_nombre,'inicio',v_carga.inicio,'fin',v_carga.fin,
   'cierre_tipo',v_carga.cierre_tipo,'revision',v_carga.revision,'revisar',v_carga.revisar,
   'server_at',v_now,'operation_id',p_operacion);
 insert into public.visura_p3_operaciones(operation_id,actor_id,almacen,payload,result)
 values (p_operacion,v_actor,p_almacen,v_payload,v_res);
 return v_res;
end;
$fn$;
revoke all on function public.visura_p3_comando(uuid,text,text,text,text,uuid,jsonb,boolean) from public,anon;
revoke all on function public.visura_p3_crear_operario(text,text) from public,anon;
grant execute on function public.visura_p3_comando(uuid,text,text,text,text,uuid,jsonb,boolean) to authenticated;
grant execute on function public.visura_p3_crear_operario(text,text) to authenticated;
