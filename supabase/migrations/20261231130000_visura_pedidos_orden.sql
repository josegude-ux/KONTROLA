-- VISURA PREPARA 0.3.158 · Orden de reparto de los clientes de cada carga (pedido por Jose, 31/12/2026).
-- Solo añade: una tabla y dos funciones. De momento, solo administración.
begin;

create table public.visura_pedidos_orden (
 codigo text primary key references public.visura_facturas_cargas(codigo) on delete cascade,
 clientes text[] not null check (cardinality(clientes) between 1 and 300),
 actor_id uuid not null references auth.users(id),
 en timestamptz not null
);
alter table public.visura_pedidos_orden enable row level security;
revoke all on public.visura_pedidos_orden from public,anon,authenticated;

-- orden: lo guardado en esta carga. previos: si no hay, los de otras cargas con clientes en común
-- (primero las que más comparten), para proponer el mismo orden de otros días.
create function public.visura_pedidos_orden_leer(p_codigo text)
returns jsonb
language plpgsql stable security definer set search_path=''
as $fn$
declare v public.visura_facturas_cargas; v_almacen text; v_orden text[]; v_en timestamptz; v_clientes text[];
begin
 select * into v from public.visura_facturas_cargas where codigo=p_codigo;
 select coalesce((select k.almacen from public.kontrola_cargas k where k.codigo=p_codigo),v.almacen) into v_almacen;
 if auth.uid() is null or not coalesce(public.kontrola_es_administrador(),false) or not coalesce(public.kontrola_puede_almacen(v_almacen),false) then
  raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 select o.clientes,o.en into v_orden,v_en from public.visura_pedidos_orden o where o.codigo=p_codigo;
 if v_orden is not null then return jsonb_build_object('orden',to_jsonb(v_orden),'en',v_en,'previos','[]'::jsonb); end if;
 select array_agg(c->>'codigo') into v_clientes from jsonb_array_elements(v.clientes) c;
 return jsonb_build_object('orden',null,'en',null,'previos',(select coalesce(jsonb_agg(to_jsonb(x.clientes) order by x.comunes desc,x.en desc),'[]'::jsonb)
  from (select o.clientes,o.en,n.comunes from public.visura_pedidos_orden o join public.visura_facturas_cargas f on f.codigo=o.codigo and f.almacen=v_almacen
   cross join lateral (select count(*) comunes from unnest(o.clientes) c where c=any(v_clientes)) n
   where n.comunes>1 order by n.comunes desc,o.en desc limit 5) x));
end;
$fn$;

create function public.visura_pedidos_ordenar(p_codigo text,p_clientes text[],p_en timestamptz default null)
returns boolean
language plpgsql security definer set search_path=''
as $fn$
declare v public.visura_facturas_cargas; v_almacen text; v_en timestamptz:=least(coalesce(p_en,clock_timestamp()),clock_timestamp());
begin
 select * into v from public.visura_facturas_cargas where codigo=p_codigo;
 select coalesce((select k.almacen from public.kontrola_cargas k where k.codigo=p_codigo),v.almacen) into v_almacen;
 if auth.uid() is null or not coalesce(public.kontrola_es_administrador(),false) or not coalesce(public.kontrola_puede_almacen(v_almacen),false) then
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

revoke all on function public.visura_pedidos_orden_leer(text),public.visura_pedidos_ordenar(text,text[],timestamptz) from public,anon;
grant execute on function public.visura_pedidos_orden_leer(text),public.visura_pedidos_ordenar(text,text[],timestamptz) to authenticated;

commit;
