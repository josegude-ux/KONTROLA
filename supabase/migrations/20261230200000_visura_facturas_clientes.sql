-- VISURA PREPARA 0.3.153 · Clientes de cada artículo en «Consulta de artículos» (OK de Jose 30/12/2026).
-- Aplicada en Supabase control-cargas-movil el 30/12/2026 por el editor SQL: NO figura en
-- supabase_migrations.schema_migrations. NO volver a aplicar en producción.
-- Guarda, una vez por carga, los clientes y artículos del PDF de facturas. Sin NIF, precios ni firmas.
-- Al guardar una carga se retiran de ESTA tabla las de más de 90 días.
-- Tabla y funciones NUEVAS: no cambia tablas, políticas ni funciones existentes.
begin;

create table public.visura_facturas_cargas (
 codigo text primary key check (codigo ~ '^[A-Z]{1,4}[0-9]{2}-[0-9]{3,8}$'),
 almacen text not null references public.kontrola_almacenes(codigo),
 fecha date not null,
 documentos integer not null check (documentos between 1 and 1000),
 clientes jsonb not null check (jsonb_typeof(clientes)='array'),
 lineas jsonb not null check (jsonb_typeof(lineas)='array'),
 creado_por uuid not null references auth.users(id),
 creado_en timestamptz not null default clock_timestamp(),
 actualizado_por uuid not null references auth.users(id),
 actualizado_en timestamptz not null default clock_timestamp()
);
create index visura_facturas_cargas_fecha on public.visura_facturas_cargas (fecha);

-- Sin acceso directo: lleva teléfonos de clientes. Solo se entra por las dos funciones de abajo.
alter table public.visura_facturas_cargas enable row level security;
revoke all on public.visura_facturas_cargas from public,anon,authenticated;

-- p_carga: {codigo,fecha,documentos,clientes:[{codigo,nombre,telefono}],lineas:[{c,s,d,q,a}]}
-- (c = posición del cliente, s = artículo, q = entregado, a = abonado).
-- Devuelve nueva, actualizada o menos (ya había una con más facturas y no se cambia sin p_forzar).
create function public.visura_facturas_guardar(p_almacen text,p_carga jsonb,p_forzar boolean default false)
returns text
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); v_codigo text:=p_carga->>'codigo'; v_almacen text; v_docs integer; v_fecha date; v_previos integer; v_clientes jsonb; v_lineas jsonb;
begin
 if v_actor is null or not coalesce(public.kontrola_puede_almacen(p_almacen),false) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if coalesce(v_codigo,'') !~ '^[A-Z]{1,4}[0-9]{2}-[0-9]{3,8}$'
   or coalesce(p_carga->>'fecha','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
   or coalesce(p_carga->>'documentos','') !~ '^[1-9][0-9]{0,2}$'
   or jsonb_typeof(p_carga->'clientes') is distinct from 'array' or jsonb_typeof(p_carga->'lineas') is distinct from 'array' then
  raise exception 'FACTURAS_INVALIDAS' using errcode='22023';
 end if;
 if jsonb_array_length(p_carga->'clientes') not between 1 and 300 or jsonb_array_length(p_carga->'lineas') not between 1 and 5000
   or exists(select 1 from jsonb_array_elements(p_carga->'clientes') c where jsonb_typeof(c)<>'object' or length(coalesce(c->>'nombre','')) not between 1 and 200
     or length(coalesce(c->>'codigo','')) not between 1 and 30 or length(coalesce(c->>'telefono',''))>30)
   or exists(select 1 from jsonb_array_elements(p_carga->'lineas') l where jsonb_typeof(l)<>'object'
     or jsonb_typeof(l->'q') is distinct from 'number' or jsonb_typeof(l->'a') is distinct from 'number'
     or coalesce(l->>'c','') !~ '^[0-9]{1,3}$' or coalesce(l->>'s','') !~ '^PRD[0-9]{5,20}$' or length(coalesce(l->>'d',''))>300) then
  raise exception 'FACTURAS_INVALIDAS' using errcode='22023';
 end if;
 -- Manda el almacén de la carga, aunque en pantalla esté elegido otro.
 select k.almacen into v_almacen from public.kontrola_cargas k where k.codigo=v_codigo;
 v_almacen:=coalesce(v_almacen,p_almacen);
 if not coalesce(public.kontrola_puede_almacen(v_almacen),false) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 v_fecha:=(p_carga->>'fecha')::date; v_docs:=(p_carga->>'documentos')::integer;
 -- Solo se guardan los campos conocidos.
 select jsonb_agg(jsonb_build_object('codigo',c->>'codigo','nombre',c->>'nombre','telefono',coalesce(c->>'telefono','')) order by n)
  into v_clientes from jsonb_array_elements(p_carga->'clientes') with ordinality x(c,n);
 select jsonb_agg(jsonb_build_object('c',(l->>'c')::integer,'s',l->>'s','d',coalesce(l->>'d',''),'q',l->'q','a',l->'a') order by n)
  into v_lineas from jsonb_array_elements(p_carga->'lineas') with ordinality x(l,n);
 perform pg_advisory_xact_lock(hashtextextended('VISURA_FACTURAS/'||v_codigo,784313));
 delete from public.visura_facturas_cargas t where t.fecha<current_date-90 and t.codigo<>v_codigo;
 select t.documentos into v_previos from public.visura_facturas_cargas t where t.codigo=v_codigo;
 if v_previos>v_docs and not coalesce(p_forzar,false) then return 'menos'; end if;
 insert into public.visura_facturas_cargas(codigo,almacen,fecha,documentos,clientes,lineas,creado_por,actualizado_por)
 values(v_codigo,v_almacen,v_fecha,v_docs,v_clientes,v_lineas,v_actor,v_actor)
 on conflict(codigo) do update set almacen=excluded.almacen,fecha=excluded.fecha,documentos=excluded.documentos,
  clientes=excluded.clientes,lineas=excluded.lineas,actualizado_por=v_actor,actualizado_en=clock_timestamp();
 return case when v_previos is null then 'nueva' else 'actualizada' end;
end;
$fn$;
revoke all on function public.visura_facturas_guardar(text,jsonb,boolean) from public,anon;
grant execute on function public.visura_facturas_guardar(text,jsonb,boolean) to authenticated;

-- Clientes de unos artículos en unas cargas: [{codigo,clientes:[{s,n,t,q,a}]}]. La carga que no sale
-- no tiene su PDF subido.
create function public.visura_facturas_consultar(p_almacen text,p_codigos text[],p_skus text[])
returns jsonb
language plpgsql stable security definer set search_path=''
as $fn$
begin
 if auth.uid() is null or not coalesce(public.kontrola_puede_almacen(p_almacen),false) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if coalesce(cardinality(p_codigos),0)>200 or coalesce(cardinality(p_skus),0)>200 then raise exception 'CONSULTA_INVALIDA' using errcode='22023'; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('codigo',t.codigo,'clientes',(
   select coalesce(jsonb_agg(jsonb_build_object('s',l->>'s','n',t.clientes->((l->>'c')::integer)->>'nombre',
     't',coalesce(t.clientes->((l->>'c')::integer)->>'telefono',''),'q',l->'q','a',l->'a')),'[]'::jsonb)
   from jsonb_array_elements(t.lineas) l where l->>'s'=any(p_skus) and t.clientes->((l->>'c')::integer) is not null)) order by t.codigo),'[]'::jsonb)
  from public.visura_facturas_cargas t left join public.kontrola_cargas k on k.codigo=t.codigo
  where t.codigo=any(p_codigos) and coalesce(k.almacen,t.almacen)=p_almacen);
end;
$fn$;
revoke all on function public.visura_facturas_consultar(text,text[],text[]) from public,anon;
grant execute on function public.visura_facturas_consultar(text,text[],text[]) to authenticated;

commit;
