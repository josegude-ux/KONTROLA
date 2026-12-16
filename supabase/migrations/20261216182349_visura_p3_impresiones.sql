-- Aplicada en Supabase control-cargas-movil el 16/12/2026 con el OK de Jose
-- (supabase_migrations.schema_migrations, versión 20261216182349, nombre visura_p3_impresiones).
-- NO volver a aplicar en producción.
-- VISURA PRUEBA_3 · Registro de hojas de carga enviadas a imprimir desde el panel.
-- Guarda, por carga, cuántas veces se ha mandado a imprimir y cuándo, para que todos los
-- dispositivos del almacén lo vean y para cotejarlo con el Excel «Panel de cargas» del ERP.
-- Solo anota que se abrió la impresión: no puede confirmar que la impresora sacó el papel.
-- Tabla y función NUEVAS: no cambia tablas, políticas ni funciones existentes.
begin;

create table public.visura_p3_impresiones (
 almacen text not null references public.kontrola_almacenes(codigo),
 codigo text not null check (codigo ~ '^LP[0-9]{2}-[0-9]{4,6}$'),
 veces integer not null default 1 check (veces>0),
 primera_en timestamptz not null default clock_timestamp(),
 ultima_en timestamptz not null default clock_timestamp(),
 ultima_por uuid not null references auth.users(id),
 primary key (almacen,codigo)
);
create index visura_p3_impresiones_ultima on public.visura_p3_impresiones (almacen,ultima_en);

alter table public.visura_p3_impresiones enable row level security;
create policy visura_p3_impresiones_read on public.visura_p3_impresiones for select to authenticated
 using (public.kontrola_puede_almacen(almacen));
revoke all on public.visura_p3_impresiones from public,anon,authenticated;
grant select on public.visura_p3_impresiones to authenticated;

-- Marca como impresas varias cargas a la vez. p_en es la hora del aparato (cola sin red):
-- si falta, es futura o tiene más de 14 días, se usa la hora del servidor.
create function public.visura_p3_marcar_impresas(p_almacen text,p_codigos text[],p_en timestamptz default null)
returns table(out_codigo text,out_veces integer,out_primera_en timestamptz,out_ultima_en timestamptz)
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); v_n integer:=coalesce(array_length(p_codigos,1),0); v_en timestamptz:=p_en;
begin
 if v_actor is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if v_n<1 or v_n>200 or exists(select 1 from unnest(p_codigos) x where x is null or x !~ '^LP[0-9]{2}-[0-9]{4,6}$')
    or (select count(distinct x) from unnest(p_codigos) x)<>v_n then
  raise exception 'IMPRESION_INVALIDA' using errcode='22023';
 end if;
 if v_en is null or v_en>clock_timestamp() or v_en<clock_timestamp()-interval '14 days' then v_en:=clock_timestamp(); end if;
 insert into public.visura_p3_impresiones as i (almacen,codigo,primera_en,ultima_en,ultima_por)
 select p_almacen,x,v_en,v_en,v_actor from unnest(p_codigos) x
 on conflict (almacen,codigo) do update set
   veces=i.veces+1,
   primera_en=least(i.primera_en,excluded.primera_en),
   ultima_en=greatest(i.ultima_en,excluded.ultima_en),
   ultima_por=v_actor;
 return query select i.codigo,i.veces,i.primera_en,i.ultima_en
  from public.visura_p3_impresiones i where i.almacen=p_almacen and i.codigo=any(p_codigos) order by i.codigo;
end;
$fn$;
revoke all on function public.visura_p3_marcar_impresas(text,text[],timestamptz) from public,anon;
grant execute on function public.visura_p3_marcar_impresas(text,text[],timestamptz) to authenticated;

commit;
