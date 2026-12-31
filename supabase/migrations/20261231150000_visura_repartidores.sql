-- VISURA PREPARA 0.3.159 · Acceso para repartidores: solo «Pedidos por cliente» y solo sus cargas (pedido por Jose, 31/12/2026).
-- El repartidor NO está en usuarios_app: para el resto de VISURA su cuenta no tiene permiso de nada.
-- Las funciones de pedidos siguen igual para administración; además admiten al repartidor de la carga.
begin;

create table public.visura_repartidores (
 usuario_id uuid primary key references auth.users(id) on delete cascade,
 nombre text not null check (length(nombre) between 1 and 60),
 almacen text not null references public.kontrola_almacenes(codigo),
 -- Cómo sale en las hojas de carga, ya normalizado (visura_nombre_reparto).
 nombres text[] not null check (cardinality(nombres)>0 and array_position(nombres,'') is null),
 activo boolean not null default true,
 creado_en timestamptz not null default clock_timestamp()
);
alter table public.visura_repartidores enable row level security;
revoke all on public.visura_repartidores from public,anon,authenticated;

-- Mayúsculas, sin tildes ni signos y sin el código de ruta de delante («DC3 JOSÉ M. …» → «JOSE M …»).
create function public.visura_nombre_reparto(p text) returns text
language sql immutable set search_path=''
as $fn$
 select regexp_replace(btrim(regexp_replace(translate(upper(coalesce(p,'')),'ÁÀÂÄÉÈÊËÍÌÎÏÓÒÔÖÚÙÛÜÇ','AAAAEEEEIIIIOOOOUUUUC'),'[^A-ZÑ0-9]+',' ','g')),'^([A-Z]{1,3}[0-9]{1,4} )+','');
$fn$;
create function public.visura_es_repartidor(p_almacen text) returns boolean
language sql stable security definer set search_path=''
as $fn$ select exists(select 1 from public.visura_repartidores r where r.usuario_id=(select auth.uid()) and r.activo and r.almacen=p_almacen); $fn$;
-- ¿El usuario es quien reparte? Una carga puede llevar varios nombres separados por «;», «,» o «/».
create function public.visura_reparte(p_almacen text,p_repartidor text) returns boolean
language sql stable security definer set search_path=''
as $fn$
 select exists(select 1 from public.visura_repartidores r,unnest(r.nombres) n,regexp_split_to_table(coalesce(p_repartidor,''),'[;,/]') t
  where r.usuario_id=(select auth.uid()) and r.activo and r.almacen=p_almacen and starts_with(public.visura_nombre_reparto(t)||' ',n||' '));
$fn$;
create function public.visura_pedidos_puede(p_codigo text,p_almacen text) returns boolean
language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and (coalesce(public.kontrola_es_administrador() and public.kontrola_puede_almacen(p_almacen),false)
  or exists(select 1 from public.kontrola_cargas k left join public.visura_p3_cabeceras h on h.almacen=k.almacen and h.codigo=k.codigo
   where k.codigo=p_codigo and not k.archivado and k.estado<>'descartada' and public.visura_reparte(k.almacen,coalesce(nullif(h.repartidor,''),k.repartidor))));
$fn$;
create function public.visura_repartidor_perfil() returns jsonb
language sql stable security definer set search_path=''
as $fn$ select jsonb_build_object('id',r.usuario_id,'nombre',r.nombre,'almacen',r.almacen) from public.visura_repartidores r where r.usuario_id=(select auth.uid()) and r.activo; $fn$;

create or replace function public.visura_pedidos_dia(p_almacen text,p_fecha date)
returns jsonb
language plpgsql stable security definer set search_path=''
as $fn$
declare v_admin boolean:=auth.uid() is not null and coalesce(public.kontrola_es_administrador(),false) and coalesce(public.kontrola_puede_almacen(p_almacen),false);
begin
 if not v_admin and not public.visura_es_repartidor(p_almacen) then
  raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('codigo',x.codigo,'matricula',coalesce(x.matricula,''),'repartidor',coalesce(nullif(h.repartidor,''),x.repartidor,''),
   'observaciones',coalesce(h.observaciones,''),'pdf',x.clientes is not null,'clientes',coalesce(n.clientes,0),'articulos',coalesce(n.articulos,0),
   'hechos',coalesce(n.hechos,0),'incidencias',coalesce(n.incidencias,0)) order by x.codigo),'[]'::jsonb)
  from (select coalesce(k.codigo,f.codigo) codigo,k.matricula,k.repartidor,f.clientes,f.lineas
    from (select * from public.kontrola_cargas where almacen=p_almacen and fecha=p_fecha and not archivado and estado<>'descartada') k
    full join (select t.* from public.visura_facturas_cargas t left join public.kontrola_cargas c on c.codigo=t.codigo
      where coalesce(c.almacen,t.almacen)=p_almacen and coalesce(c.fecha,t.fecha)=p_fecha and not coalesce(c.archivado,false) and coalesce(c.estado,'')<>'descartada') f on f.codigo=k.codigo) x
  left join public.visura_p3_cabeceras h on h.almacen=p_almacen and h.codigo=x.codigo
  left join lateral (select count(distinct l->>'c') clientes,count(*) articulos,count(*) filter (where m.estado in ('ok','incidencia')) hechos,
     count(*) filter (where m.estado='incidencia') incidencias
    from jsonb_array_elements(x.lineas) l
    left join public.visura_pedidos_marcas m on m.codigo=x.codigo and m.cliente=x.clientes->((l->>'c')::integer)->>'codigo' and m.sku=l->>'s' and m.pedida=(l->>'q')::numeric
    where (l->>'q')::numeric>0) n on x.clientes is not null
  where v_admin or public.visura_reparte(p_almacen,coalesce(nullif(h.repartidor,''),x.repartidor)));
end;
$fn$;

create or replace function public.visura_pedidos_carga(p_codigo text)
returns jsonb
language plpgsql stable security definer set search_path=''
as $fn$
declare v public.visura_facturas_cargas; v_almacen text;
begin
 select * into v from public.visura_facturas_cargas where codigo=p_codigo;
 select coalesce((select k.almacen from public.kontrola_cargas k where k.codigo=p_codigo),v.almacen) into v_almacen;
 if not public.visura_pedidos_puede(p_codigo,v_almacen) then
  raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 return jsonb_build_object('codigo',v.codigo,'clientes',v.clientes,'lineas',v.lineas,
  -- La unidad (caja, botella, barril…) solo viene en la hoja de carga.
  'unidades',(select coalesce(jsonb_object_agg(u.sku,u.unidad),'{}'::jsonb) from (select p->>'sku' sku,min(p->>'unit') unidad from public.kontrola_cargas k,jsonb_array_elements(k.productos) p
    where k.codigo=p_codigo and coalesce(p->>'sku','')<>'' and coalesce(p->>'unit','')<>'' group by 1 having count(distinct p->>'unit')=1) u),
  'marcas',(select coalesce(jsonb_agg(jsonb_build_object('c',m.cliente,'s',m.sku,'e',m.estado,'p',m.pedida,'n',m.cantidad,'t',m.tipo,'o',m.nota,'en',m.en) order by m.cliente,m.sku),'[]'::jsonb)
    from public.visura_pedidos_marcas m where m.codigo=p_codigo));
end;
$fn$;

create or replace function public.visura_pedidos_marcar(p_codigo text,p_cliente text,p_marcas jsonb,p_en timestamptz default null)
returns integer
language plpgsql security definer set search_path=''
as $fn$
declare v public.visura_facturas_cargas; v_almacen text; v_en timestamptz:=least(coalesce(p_en,clock_timestamp()),clock_timestamp()); v_n integer;
begin
 select * into v from public.visura_facturas_cargas where codigo=p_codigo;
 select coalesce((select k.almacen from public.kontrola_cargas k where k.codigo=p_codigo),v.almacen) into v_almacen;
 if not public.visura_pedidos_puede(p_codigo,v_almacen) then
  raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if jsonb_typeof(p_marcas) is distinct from 'array' then raise exception 'MARCAS_INVALIDAS' using errcode='22023'; end if;
 if jsonb_array_length(p_marcas) not between 1 and 500
   or not exists(select 1 from jsonb_array_elements(v.clientes) c where c->>'codigo'=p_cliente)
   or exists(select 1 from jsonb_array_elements(p_marcas) m where jsonb_typeof(m)<>'object' or coalesce(m->>'s','')='' or coalesce(m->>'e','') not in ('ok','incidencia','pendiente')
     or jsonb_typeof(m->'p') is distinct from 'number'
     or (m->>'e'='incidencia')<>(coalesce(jsonb_typeof(m->'n'),'null')='number')) then
  raise exception 'MARCAS_INVALIDAS' using errcode='22023';
 end if;
 -- Lo marcado sin cobertura llega más tarde: vale la marca más reciente, no la última en llegar.
 insert into public.visura_pedidos_marcas as t(codigo,cliente,sku,estado,pedida,cantidad,tipo,nota,actor_id,en)
 select p_codigo,p_cliente,m->>'s',m->>'e',(m->>'p')::numeric,case when m->>'e'='incidencia' then (m->>'n')::numeric end,
  case when m->>'e'='incidencia' then coalesce(m->>'t','') else '' end,case when m->>'e'='incidencia' then coalesce(m->>'o','') else '' end,auth.uid(),v_en
 from (select distinct on (x->>'s') x m from jsonb_array_elements(p_marcas) x order by x->>'s') y
 on conflict(codigo,cliente,sku) do update set estado=excluded.estado,pedida=excluded.pedida,cantidad=excluded.cantidad,tipo=excluded.tipo,nota=excluded.nota,actor_id=excluded.actor_id,en=excluded.en
  where excluded.en>=t.en;
 get diagnostics v_n=row_count;
 return v_n;
exception when check_violation or numeric_value_out_of_range then raise exception 'MARCAS_INVALIDAS' using errcode='22023';
end;
$fn$;

create or replace function public.visura_pedidos_orden_leer(p_codigo text)
returns jsonb
language plpgsql stable security definer set search_path=''
as $fn$
declare v public.visura_facturas_cargas; v_almacen text; v_orden text[]; v_en timestamptz; v_clientes text[];
begin
 select * into v from public.visura_facturas_cargas where codigo=p_codigo;
 select coalesce((select k.almacen from public.kontrola_cargas k where k.codigo=p_codigo),v.almacen) into v_almacen;
 if not public.visura_pedidos_puede(p_codigo,v_almacen) then
  raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 select o.clientes,o.en into v_orden,v_en from public.visura_pedidos_orden o where o.codigo=p_codigo;
 if v_orden is not null then return jsonb_build_object('orden',to_jsonb(v_orden),'en',v_en,'previos','[]'::jsonb); end if;
 select array_agg(c->>'codigo') into v_clientes from jsonb_array_elements(v.clientes) c;
 return jsonb_build_object('orden',null,'en',null,'previos',(select coalesce(jsonb_agg((select jsonb_agg(c order by i) from unnest(x.clientes) with ordinality u(c,i) where c=any(v_clientes)) order by x.comunes desc,x.en desc),'[]'::jsonb)
  from (select o.clientes,o.en,n.comunes from public.visura_pedidos_orden o join public.visura_facturas_cargas f on f.codigo=o.codigo and f.almacen=v_almacen
   cross join lateral (select count(*) comunes from unnest(o.clientes) c where c=any(v_clientes)) n
   where n.comunes>1 order by n.comunes desc,o.en desc limit 5) x));
end;
$fn$;

create or replace function public.visura_pedidos_ordenar(p_codigo text,p_clientes text[],p_en timestamptz default null)
returns boolean
language plpgsql security definer set search_path=''
as $fn$
declare v public.visura_facturas_cargas; v_almacen text; v_en timestamptz:=least(coalesce(p_en,clock_timestamp()),clock_timestamp());
begin
 select * into v from public.visura_facturas_cargas where codigo=p_codigo;
 select coalesce((select k.almacen from public.kontrola_cargas k where k.codigo=p_codigo),v.almacen) into v_almacen;
 if not public.visura_pedidos_puede(p_codigo,v_almacen) then
  raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if v.codigo is null or coalesce(cardinality(p_clientes),0) not between 1 and 300
   or exists(select 1 from unnest(p_clientes) c where c is null or length(c) not between 1 and 30)
   or (select count(distinct c) from unnest(p_clientes) c)<>cardinality(p_clientes) then
  raise exception 'ORDEN_INVALIDO' using errcode='22023'; end if;
 -- Vale el orden más reciente, no el último en llegar.
 insert into public.visura_pedidos_orden as t(codigo,clientes,actor_id,en) values(p_codigo,p_clientes,auth.uid(),v_en)
 on conflict(codigo) do update set clientes=excluded.clientes,actor_id=excluded.actor_id,en=excluded.en where excluded.en>=t.en;
 return found;
end;
$fn$;

-- Los nombres de artículo que escribe Jose también los ve el repartidor.
create policy visura_articulo_nombres_repartidor on public.visura_articulo_nombres for select to authenticated using (public.visura_es_repartidor(almacen));

revoke all on function public.visura_nombre_reparto(text),public.visura_es_repartidor(text),public.visura_reparte(text,text),public.visura_pedidos_puede(text,text),public.visura_repartidor_perfil() from public,anon,authenticated;
grant execute on function public.visura_es_repartidor(text),public.visura_repartidor_perfil() to authenticated;

commit;
