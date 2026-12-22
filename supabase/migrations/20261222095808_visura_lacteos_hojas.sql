-- Aplicada en Supabase control-cargas-movil el 22/12/2026 con el OK de Jose
-- (supabase_migrations.schema_migrations, versión 20261222095808, nombre visura_lacteos_hojas).
-- NO volver a aplicar en producción.
-- VISURA PREPARA 0.3.122 · Informes de yogures y leche (Jose, 22/12/2026: «de momento el 1 y el 6»).
-- Guarda, una vez por carga, las líneas de las hojas subidas en «Etiquetas de carga» para que el
-- resumen del día y la evolución se vean igual en todos los dispositivos.
-- Si la misma carga llega en dos PDF, vale siempre la impresa más tarde.
-- Tabla y funciones NUEVAS: no cambia tablas, políticas ni funciones existentes.
begin;

create table public.visura_lacteos_hojas (
 almacen text not null references public.kontrola_almacenes(codigo),
 codigo text not null check (codigo ~ '^[A-Z]{1,4}[0-9]{2}-[0-9]{3,8}$'),
 fecha date not null,
 ruta text not null default '' check (length(ruta)<=60),
 peso_kg numeric,
 impresa timestamp not null,
 clientes jsonb not null check (jsonb_typeof(clientes)='array'),
 lineas jsonb not null check (jsonb_typeof(lineas)='array'),
 creado_por uuid not null references auth.users(id),
 creado_en timestamptz not null default clock_timestamp(),
 actualizado_por uuid not null references auth.users(id),
 actualizado_en timestamptz not null default clock_timestamp(),
 primary key (almacen,codigo)
);
create index visura_lacteos_hojas_fecha on public.visura_lacteos_hojas (almacen,fecha);

alter table public.visura_lacteos_hojas enable row level security;
create policy visura_lacteos_hojas_read on public.visura_lacteos_hojas for select to authenticated
 using (public.kontrola_puede_almacen(almacen));
revoke all on public.visura_lacteos_hojas from public,anon,authenticated;
grant select on public.visura_lacteos_hojas to authenticated;

-- p_hojas: [{codigo,fecha,ruta,pesoKg,impresa,clientes:[{nombre,codigo}],lineas:[{c,s,d,q,u,l,f}]}]
-- Devuelve qué pasó con cada carga: nueva, actualizada, igual o antigua (había una impresa después).
create function public.visura_lacteos_guardar(p_almacen text,p_hojas jsonb)
returns table(out_codigo text,out_resultado text)
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); h jsonb; v public.visura_lacteos_hojas; v_impresa timestamp; v_fecha date; v_peso numeric; v_n integer;
begin
 if v_actor is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if jsonb_typeof(p_hojas) is distinct from 'array' or jsonb_array_length(p_hojas) not between 1 and 50 then
  raise exception 'HOJA_INVALIDA' using errcode='22023';
 end if;
 for h in select x from jsonb_array_elements(p_hojas) x order by x->>'codigo' loop
  if coalesce(h->>'codigo','') !~ '^[A-Z]{1,4}[0-9]{2}-[0-9]{3,8}$'
    or coalesce(h->>'fecha','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
    or coalesce(h->>'impresa','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$'
    or length(coalesce(h->>'ruta',''))>60
    or coalesce(jsonb_typeof(h->'pesoKg'),'null') not in ('number','null')
    or jsonb_typeof(h->'clientes') is distinct from 'array' or jsonb_typeof(h->'lineas') is distinct from 'array' then
   raise exception 'HOJA_INVALIDA' using errcode='22023';
  end if;
  if jsonb_array_length(h->'clientes') not between 1 and 300 or jsonb_array_length(h->'lineas') not between 1 and 5000
    or exists(select 1 from jsonb_array_elements(h->'clientes') c where jsonb_typeof(c)<>'object' or length(coalesce(c->>'nombre',''))>200 or length(coalesce(c->>'codigo',''))>30)
    or exists(select 1 from jsonb_array_elements(h->'lineas') l where
      jsonb_typeof(l)<>'object' or jsonb_typeof(l->'q') is distinct from 'number' or jsonb_typeof(l->'c') is distinct from 'number'
      or coalesce(l->>'s','') !~ '^PRD[0-9]{5,}$' or length(l->>'s')>30 or length(coalesce(l->>'d',''))>300
      or length(coalesce(l->>'u','')) not between 1 and 30 or length(coalesce(l->>'l',''))>40
      or coalesce(l->>'f','') not in ('yogur','leche','queso','nata','mantequilla','otros')) then
   raise exception 'HOJA_INVALIDA' using errcode='22023';
  end if;
  v_fecha:=(h->>'fecha')::date; v_impresa:=(h->>'impresa')::timestamp; v_peso:=(h->>'pesoKg')::numeric;
  out_codigo:=h->>'codigo';
  insert into public.visura_lacteos_hojas(almacen,codigo,fecha,ruta,peso_kg,impresa,clientes,lineas,creado_por,actualizado_por)
  values (p_almacen,out_codigo,v_fecha,coalesce(h->>'ruta',''),v_peso,v_impresa,h->'clientes',h->'lineas',v_actor,v_actor)
  on conflict (almacen,codigo) do nothing;
  get diagnostics v_n=row_count;
  if v_n=1 then out_resultado:='nueva'; return next; continue; end if;
  select * into v from public.visura_lacteos_hojas t where t.almacen=p_almacen and t.codigo=out_codigo for update;
  if v_impresa<v.impresa then out_resultado:='antigua';
  elsif v_impresa=v.impresa and (jsonb_array_length(h->'lineas')<=jsonb_array_length(v.lineas)) then out_resultado:='igual';
  else
   update public.visura_lacteos_hojas t set fecha=v_fecha,ruta=coalesce(h->>'ruta',''),peso_kg=v_peso,impresa=v_impresa,
     clientes=h->'clientes',lineas=h->'lineas',actualizado_por=v_actor,actualizado_en=clock_timestamp()
    where t.almacen=p_almacen and t.codigo=out_codigo;
   out_resultado:='actualizada';
  end if;
  return next;
 end loop;
end;
$fn$;
revoke all on function public.visura_lacteos_guardar(text,jsonb) from public,anon;
grant execute on function public.visura_lacteos_guardar(text,jsonb) to authenticated;

-- Evolución por día, mes o año. «entregas» = clientes de cada carga. Los bultos no incluyen kilos a
-- granel ni palés; las devoluciones (cantidades negativas) van aparte y nunca se restan.
create function public.visura_lacteos_evolucion(p_almacen text,p_agrupar text,p_desde date,p_hasta date)
returns table(periodo date,cargas integer,entregas integer,lineas integer,yogur numeric,leche numeric,otros numeric,kg numeric,peso numeric,devueltas numeric)
language plpgsql stable security definer set search_path=''
as $fn$
declare v_unidad text:=case p_agrupar when 'dia' then 'day' when 'mes' then 'month' when 'anio' then 'year' end;
begin
 if auth.uid() is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if v_unidad is null or p_desde is null or p_hasta is null or p_hasta<p_desde or (v_unidad='day' and p_hasta-p_desde>400) then
  raise exception 'PERIODO_INVALIDO' using errcode='22023';
 end if;
 return query
 select date_trunc(v_unidad,t.fecha::timestamp)::date,count(*)::integer,sum(jsonb_array_length(t.clientes))::integer,sum(b.n)::integer,
  sum(b.yogur),sum(b.leche),sum(b.otros),sum(b.kg),sum(coalesce(t.peso_kg,0)),sum(b.dev)
 from public.visura_lacteos_hojas t
 cross join lateral (
  select count(*) filter (where z.q>0) n,
   coalesce(sum(z.q) filter (where z.q>0 and z.u not in ('KG','PALET') and z.f='yogur'),0) yogur,
   coalesce(sum(z.q) filter (where z.q>0 and z.u not in ('KG','PALET') and z.f='leche'),0) leche,
   coalesce(sum(z.q) filter (where z.q>0 and z.u not in ('KG','PALET') and z.f not in ('yogur','leche')),0) otros,
   coalesce(sum(z.q) filter (where z.q>0 and z.u='KG'),0) kg,
   coalesce(-sum(z.q) filter (where z.q<0 and z.u not in ('KG','PALET')),0) dev
  from (select (l->>'q')::numeric q,upper(l->>'u') u,l->>'f' f from jsonb_array_elements(t.lineas) l) z
 ) b
 where t.almacen=p_almacen and t.fecha between p_desde and p_hasta
 group by 1 order by 1;
end;
$fn$;
revoke all on function public.visura_lacteos_evolucion(text,text,date,date) from public,anon;
grant execute on function public.visura_lacteos_evolucion(text,text,date,date) to authenticated;

commit;
