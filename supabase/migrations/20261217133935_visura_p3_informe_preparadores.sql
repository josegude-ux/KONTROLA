-- Aplicada en Supabase control-cargas-movil el 17/12/2026 con el OK de Jose
-- (supabase_migrations.schema_migrations, versión 20261217133935, nombre visura_p3_informe_preparadores).
-- NO volver a aplicar en producción.
-- VISURA PREPARA 0.3.94 · Informe de preparadores: acumulado semanal, mensual y anual.
-- Función NUEVA y SOLO DE LECTURA: no cambia tablas, políticas ni funciones existentes.
-- Suma, por preparador, las cargas EMPEZADAS (en preparación o finalizadas) cuya fecha de carga
-- está entre p_desde y p_hasta, a partir de las líneas de mercancía guardadas en kontrola_cargas.
-- Cuenta también las cargas archivadas: ocultar o archivar no debe quitar trabajo del acumulado.
-- Solo Coruña: se excluyen las marcadas FERROL en visura_p3_cargas.ruta (la app lo guarda desde 0.3.94)
-- y las que el aparato indica en p_excluir (cargas anteriores, cuyo destino solo sabe el aparato).
-- Bultos: CAJA, BOTELLA, BARRIL y «otros» (resto de unidades); KG (granel) y PALET no son bultos.
begin;

create function public.visura_p3_informe_preparadores(p_almacen text,p_desde date,p_hasta date,p_excluir text[] default '{}')
returns table(nombre text,cargas integer,kg numeric,cajas numeric,botellas numeric,barriles numeric,otros numeric)
language plpgsql stable security definer set search_path=''
as $fn$
begin
 if auth.uid() is null or not public.kontrola_puede_almacen(p_almacen) then raise exception 'SIN_AUTORIZACION' using errcode='42501'; end if;
 if p_desde is null or p_hasta is null or p_hasta<p_desde or p_hasta-p_desde>400 then raise exception 'PERIODO_INVALIDO' using errcode='22023'; end if;
 return query
 with prep as (
  select distinct on (p.codigo) p.codigo,p.estado,p.operario_nombre,p.ruta
  from public.visura_p3_cargas p where p.almacen=p_almacen
  order by p.codigo,p.actualizado_en desc nulls last
 )
 select coalesce(nullif(btrim(pr.operario_nombre),''),'')::text,
  count(*)::integer,
  coalesce(sum(greatest(coalesce(k.peso_kg,0),0)),0),
  coalesce(sum(b.cajas),0),coalesce(sum(b.botellas),0),coalesce(sum(b.barriles),0),coalesce(sum(b.otros),0)
 from public.kontrola_cargas k
 join prep pr on pr.codigo=k.codigo
 cross join lateral (
  select coalesce(sum(z.q) filter (where z.u='CAJA'),0) cajas,
         coalesce(sum(z.q) filter (where z.u='BOTELLA'),0) botellas,
         coalesce(sum(z.q) filter (where z.u='BARRIL'),0) barriles,
         coalesce(sum(z.q) filter (where z.u not in ('CAJA','BOTELLA','BARRIL','KG','PALET')),0) otros
  from (select upper(btrim(coalesce(x->>'unit',''))) u,
               case when (x->>'qty') ~ '^[0-9]+(\.[0-9]+)?$' then (x->>'qty')::numeric else 0 end q
        from jsonb_array_elements(case when jsonb_typeof(k.productos)='array' then k.productos else '[]'::jsonb end) x) z
 ) b
 where k.almacen=p_almacen and k.fecha between p_desde and p_hasta
  and pr.estado in ('en_preparacion','finalizada')
  and upper(btrim(coalesce(pr.ruta,'')))<>'FERROL'
  and not (k.codigo = any(coalesce(p_excluir,'{}'::text[])))
 group by 1;
end;
$fn$;
revoke all on function public.visura_p3_informe_preparadores(text,date,date,text[]) from public,anon;
grant execute on function public.visura_p3_informe_preparadores(text,date,date,text[]) to authenticated;

commit;
