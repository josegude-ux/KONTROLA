-- VISURA PREPARA 0.3.156 · Pedidos de entrega por cliente (OK de Jose 31/12/2026, tarjeta de decisión).
-- 1) Función NUEVA para guardar las facturas también con la dirección de entrega y con códigos sin «PRD»
--    (albaranes por cuenta de otro proveedor). visura_facturas_guardar no se toca.
-- 2) Tabla NUEVA con lo marcado en cada pedido. De momento, solo administración.
begin;

create function public.visura_pedidos_guardar(p_almacen text,p_carga jsonb,p_forzar boolean default false)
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
     or length(coalesce(c->>'codigo','')) not between 1 and 30 or length(coalesce(c->>'telefono',''))>30 or length(coalesce(c->>'direccion',''))>200)
   or exists(select 1 from jsonb_array_elements(p_carga->'lineas') l where jsonb_typeof(l)<>'object'
     or jsonb_typeof(l->'q') is distinct from 'number' or jsonb_typeof(l->'a') is distinct from 'number'
     or coalesce(l->>'c','') !~ '^[0-9]{1,3}$' or coalesce(l->>'s','') !~ '^(PRD[0-9]{5,20}|[0-9]{3,12})$' or length(coalesce(l->>'d',''))>300) then
  raise exception 'FACTURAS_INVALIDAS' using errcode='22023';
 end if;
 -- Manda el almacén de la carga, aunque en pantalla esté elegido otro.
 select k.almacen into v_almacen from public.kontrola_cargas k where k.codigo=v_codigo;
 v_almacen:=coalesce(v_almacen,p_almacen);
 if not coalesce(public.kontrola_puede_almacen(v_almacen),false) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 v_fecha:=(p_carga->>'fecha')::date; v_docs:=(p_carga->>'documentos')::integer;
 -- Solo se guardan los campos conocidos.
 select jsonb_agg(jsonb_build_object('codigo',c->>'codigo','nombre',c->>'nombre','direccion',coalesce(c->>'direccion',''),'telefono',coalesce(c->>'telefono','')) order by n)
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

-- Una fila por artículo y cliente. pedida = cantidad que pedía el PDF al marcar: si se sube un PDF
-- nuevo con otra cantidad, la marca deja de valer y el artículo vuelve a pendiente.
create table public.visura_pedidos_marcas (
 codigo text not null references public.visura_facturas_cargas(codigo) on delete cascade,
 cliente text not null check (length(cliente) between 1 and 30),
 sku text not null check (length(sku) between 1 and 30),
 estado text not null check (estado in ('ok','incidencia','pendiente')),
 pedida numeric not null check (pedida>0),
 cantidad numeric check (cantidad>=0),
 tipo text not null default '' check (tipo in ('','falta','sobra','cambiado','roto')),
 nota text not null default '' check (length(nota)<=1000),
 actor_id uuid not null references auth.users(id),
 en timestamptz not null,
 primary key (codigo,cliente,sku),
 check ((estado='incidencia')=(cantidad is not null))
);
alter table public.visura_pedidos_marcas enable row level security;
revoke all on public.visura_pedidos_marcas from public,anon,authenticated;

create function public.visura_pedidos_dia(p_almacen text,p_fecha date)
returns jsonb
language plpgsql stable security definer set search_path=''
as $fn$
begin
 if auth.uid() is null or not coalesce(public.kontrola_es_administrador(),false) or not coalesce(public.kontrola_puede_almacen(p_almacen),false) then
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
    where (l->>'q')::numeric>0) n on x.clientes is not null);
end;
$fn$;

create function public.visura_pedidos_carga(p_codigo text)
returns jsonb
language plpgsql stable security definer set search_path=''
as $fn$
declare v public.visura_facturas_cargas; v_almacen text;
begin
 select * into v from public.visura_facturas_cargas where codigo=p_codigo;
 select coalesce((select k.almacen from public.kontrola_cargas k where k.codigo=p_codigo),v.almacen) into v_almacen;
 if auth.uid() is null or not coalesce(public.kontrola_es_administrador(),false) or not coalesce(public.kontrola_puede_almacen(v_almacen),false) then
  raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 return jsonb_build_object('codigo',v.codigo,'clientes',v.clientes,'lineas',v.lineas,
  -- La unidad (caja, botella, barril…) solo viene en la hoja de carga.
  'unidades',(select coalesce(jsonb_object_agg(u.sku,u.unidad),'{}'::jsonb) from (select p->>'sku' sku,min(p->>'unit') unidad from public.kontrola_cargas k,jsonb_array_elements(k.productos) p
    where k.codigo=p_codigo and coalesce(p->>'sku','')<>'' and coalesce(p->>'unit','')<>'' group by 1 having count(distinct p->>'unit')=1) u),
  'marcas',(select coalesce(jsonb_agg(jsonb_build_object('c',m.cliente,'s',m.sku,'e',m.estado,'p',m.pedida,'n',m.cantidad,'t',m.tipo,'o',m.nota,'en',m.en) order by m.cliente,m.sku),'[]'::jsonb)
    from public.visura_pedidos_marcas m where m.codigo=p_codigo));
end;
$fn$;

create function public.visura_pedidos_marcar(p_codigo text,p_cliente text,p_marcas jsonb,p_en timestamptz default null)
returns integer
language plpgsql security definer set search_path=''
as $fn$
declare v public.visura_facturas_cargas; v_almacen text; v_en timestamptz:=least(coalesce(p_en,clock_timestamp()),clock_timestamp()); v_n integer;
begin
 select * into v from public.visura_facturas_cargas where codigo=p_codigo;
 select coalesce((select k.almacen from public.kontrola_cargas k where k.codigo=p_codigo),v.almacen) into v_almacen;
 if auth.uid() is null or not coalesce(public.kontrola_es_administrador(),false) or not coalesce(public.kontrola_puede_almacen(v_almacen),false) then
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

revoke all on function public.visura_pedidos_guardar(text,jsonb,boolean),public.visura_pedidos_dia(text,date),public.visura_pedidos_carga(text),public.visura_pedidos_marcar(text,text,jsonb,timestamptz) from public,anon;
grant execute on function public.visura_pedidos_guardar(text,jsonb,boolean),public.visura_pedidos_dia(text,date),public.visura_pedidos_carga(text),public.visura_pedidos_marcar(text,text,jsonb,timestamptz) to authenticated;

commit;
