-- VISURA PREPARA 0.3.161 · Lo que sobra al terminar el reparto de cada carga (pedido por Jose, 31/12/2026).
-- Solo añade: una tabla y dos funciones. Mismos permisos que el resto de «Pedidos por cliente».
begin;

-- Una fila por carga. lista vacía = el repartidor ha dicho que no sobra nada.
create table public.visura_pedidos_sobrantes (
 codigo text primary key references public.visura_facturas_cargas(codigo) on delete cascade,
 lista jsonb not null check (jsonb_typeof(lista)='array'),
 actor_id uuid not null references auth.users(id),
 en timestamptz not null
);
alter table public.visura_pedidos_sobrantes enable row level security;
revoke all on public.visura_pedidos_sobrantes from public,anon,authenticated;

-- {codigo:{lista,en}} de las cargas pedidas que el usuario puede ver.
create function public.visura_pedidos_sobrantes_leer(p_codigos text[])
returns jsonb
language plpgsql stable security definer set search_path=''
as $fn$
begin
 if auth.uid() is null then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 return (select coalesce(jsonb_object_agg(s.codigo,jsonb_build_object('lista',s.lista,'en',s.en)),'{}'::jsonb)
  from public.visura_pedidos_sobrantes s join public.visura_facturas_cargas f on f.codigo=s.codigo left join public.kontrola_cargas k on k.codigo=s.codigo
  where s.codigo=any(p_codigos) and public.visura_pedidos_puede(s.codigo,coalesce(k.almacen,f.almacen)));
end;
$fn$;

create function public.visura_pedidos_sobrantes_guardar(p_codigo text,p_lista jsonb,p_en timestamptz default null)
returns boolean
language plpgsql security definer set search_path=''
as $fn$
declare v public.visura_facturas_cargas; v_almacen text; v_lista jsonb; v_en timestamptz:=least(coalesce(p_en,clock_timestamp()),clock_timestamp());
begin
 select * into v from public.visura_facturas_cargas where codigo=p_codigo;
 select coalesce((select k.almacen from public.kontrola_cargas k where k.codigo=p_codigo),v.almacen) into v_almacen;
 if not public.visura_pedidos_puede(p_codigo,v_almacen) then
  raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if v.codigo is null or jsonb_typeof(p_lista) is distinct from 'array' then raise exception 'SOBRANTES_INVALIDOS' using errcode='22023'; end if;
 if jsonb_array_length(p_lista)>200 or exists(select 1 from jsonb_array_elements(p_lista) l where jsonb_typeof(l)<>'object'
   or length(coalesce(l->>'s',''))>30 or length(coalesce(l->>'d','')) not between 1 and 300
   or case when jsonb_typeof(l->'q')='number' then (l->>'q')::numeric<=0 or (l->>'q')::numeric>100000 else true end) then
  raise exception 'SOBRANTES_INVALIDOS' using errcode='22023'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('s',coalesce(l->>'s',''),'d',l->>'d','q',l->'q') order by n),'[]'::jsonb)
  into v_lista from jsonb_array_elements(p_lista) with ordinality x(l,n);
 -- Vale lo más reciente, no lo último en llegar.
 insert into public.visura_pedidos_sobrantes as t(codigo,lista,actor_id,en) values(p_codigo,v_lista,auth.uid(),v_en)
 on conflict(codigo) do update set lista=excluded.lista,actor_id=excluded.actor_id,en=excluded.en where excluded.en>=t.en;
 return found;
end;
$fn$;

revoke all on function public.visura_pedidos_sobrantes_leer(text[]),public.visura_pedidos_sobrantes_guardar(text,jsonb,timestamptz) from public,anon;
grant execute on function public.visura_pedidos_sobrantes_leer(text[]),public.visura_pedidos_sobrantes_guardar(text,jsonb,timestamptz) to authenticated;

commit;
