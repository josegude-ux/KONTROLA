-- Aplicada en Supabase control-cargas-movil el 17/12/2026 con el OK de Jose
-- (supabase_migrations.schema_migrations, versión 20261217184007, nombre visura_p3_cabeceras_destino).
-- NO volver a aplicar en producción.
-- VISURA PRUEBA_3 · La cabecera compartida guarda también el destino (Coruña/Ferrol) que muestra el panel,
-- para que Control de Cargas filtre igual en todos los móviles.
begin;
alter table public.visura_p3_cabeceras add column destino text not null default '' check (destino in ('','CORUÑA','FERROL'));

create or replace function public.visura_p3_guardar_cabeceras(p_almacen text,p_filas jsonb)
returns integer
language plpgsql security definer set search_path=''
as $fn$
declare v_actor uuid:=auth.uid(); v_n integer;
begin
 if v_actor is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if jsonb_typeof(p_filas) is distinct from 'array' or jsonb_array_length(p_filas) not between 1 and 200
    or exists(select 1 from jsonb_array_elements(p_filas) f where coalesce(f->>'codigo','') !~ '^LP[0-9]{2}-[0-9]{4,6}$'
      or length(coalesce(f->>'repartidor',''))>200 or length(coalesce(f->>'acompanante',''))>200 or length(coalesce(f->>'observaciones',''))>1000
      or coalesce(f->>'destino','') not in ('','CORUÑA','FERROL'))
    or (select count(distinct f->>'codigo') from jsonb_array_elements(p_filas) f)<>jsonb_array_length(p_filas) then
  raise exception 'CABECERA_INVALIDA' using errcode='22023';
 end if;
 insert into public.visura_p3_cabeceras as c (almacen,codigo,repartidor,acompanante,observaciones,destino,actualizado_por)
 select p_almacen,f->>'codigo',btrim(coalesce(f->>'repartidor','')),btrim(coalesce(f->>'acompanante','')),btrim(coalesce(f->>'observaciones','')),coalesce(f->>'destino',''),v_actor
  from jsonb_array_elements(p_filas) f
 on conflict (almacen,codigo) do update set
  repartidor=excluded.repartidor,acompanante=excluded.acompanante,observaciones=excluded.observaciones,destino=excluded.destino,
  actualizado_por=v_actor,actualizado_en=clock_timestamp()
 where (c.repartidor,c.acompanante,c.observaciones,c.destino) is distinct from (excluded.repartidor,excluded.acompanante,excluded.observaciones,excluded.destino);
 get diagnostics v_n=row_count;
 return v_n;
end;
$fn$;
revoke all on function public.visura_p3_guardar_cabeceras(text,jsonb) from public,anon;
grant execute on function public.visura_p3_guardar_cabeceras(text,jsonb) to authenticated;

commit;
