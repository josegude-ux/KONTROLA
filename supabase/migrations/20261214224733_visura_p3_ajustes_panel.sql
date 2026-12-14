-- Aplicada en Supabase control-cargas-movil el 14/12/2026 con el OK de Jose
-- (supabase_migrations.schema_migrations, versión 20261214224733, nombre visura_p3_ajustes_panel).
-- NO volver a aplicar en producción.
-- VISURA PRUEBA_3 · Ajustes manuales del panel de cargas compartidos entre dispositivos.
-- Solo guarda el destino (CORUÑA/FERROL) y la ruta escritos a mano en el panel.
-- Tabla y función NUEVAS: no cambia tablas, políticas ni funciones existentes.
begin;

create table public.visura_p3_ajustes (
 almacen text not null references public.kontrola_almacenes(codigo),
 codigo text not null check (codigo ~ '^LP[0-9]{2}-[0-9]{4,6}$'),
 destino text check (destino is null or destino in ('','CORUÑA','FERROL')),
 ruta text check (ruta is null or length(ruta)<=120),
 revision bigint not null default 1 check (revision>0),
 actualizado_por uuid not null references auth.users(id),
 actualizado_en timestamptz not null default clock_timestamp(),
 primary key (almacen,codigo)
);
create index visura_p3_ajustes_actualizado on public.visura_p3_ajustes (almacen,actualizado_en);

alter table public.visura_p3_ajustes enable row level security;
create policy visura_p3_ajustes_read on public.visura_p3_ajustes for select to authenticated
 using (public.kontrola_puede_almacen(almacen));
revoke all on public.visura_p3_ajustes from public,anon,authenticated;
grant select on public.visura_p3_ajustes to authenticated;

-- Guarda un único campo (destino o ruta). Gana el último cambio recibido por el servidor.
create function public.visura_p3_guardar_ajuste(p_almacen text,p_codigo text,p_campo text,p_valor text)
returns table(out_codigo text,out_destino text,out_ruta text,out_revision bigint,out_actualizado_en timestamptz)
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); v_valor text:=btrim(coalesce(p_valor,''));
begin
 if v_actor is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if p_codigo is null or p_codigo !~ '^LP[0-9]{2}-[0-9]{4,6}$' or p_campo not in ('destino','ruta') then raise exception 'AJUSTE_INVALIDO' using errcode='22023'; end if;
 if p_campo='destino' and v_valor not in ('','CORUÑA','FERROL') then raise exception 'DESTINO_INVALIDO' using errcode='22023'; end if;
 if p_campo='ruta' and length(v_valor)>120 then raise exception 'RUTA_INVALIDA' using errcode='22023'; end if;
 insert into public.visura_p3_ajustes as a (almacen,codigo,destino,ruta,actualizado_por)
 values (p_almacen,p_codigo,
   case when p_campo='destino' then v_valor end,
   case when p_campo='ruta' then v_valor end,v_actor)
 on conflict (almacen,codigo) do update set
   destino=case when p_campo='destino' then v_valor else a.destino end,
   ruta=case when p_campo='ruta' then v_valor else a.ruta end,
   revision=a.revision+1,actualizado_por=v_actor,actualizado_en=clock_timestamp();
 return query select a.codigo,a.destino,a.ruta,a.revision,a.actualizado_en
  from public.visura_p3_ajustes a where a.almacen=p_almacen and a.codigo=p_codigo;
end;
$fn$;
revoke all on function public.visura_p3_guardar_ajuste(text,text,text,text) from public,anon;
grant execute on function public.visura_p3_guardar_ajuste(text,text,text,text) to authenticated;

commit;
