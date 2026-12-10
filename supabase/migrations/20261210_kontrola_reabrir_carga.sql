-- VISURA 200 · reapertura de cargas cerradas (decisión 000 CP000-049).
-- No crea tablas: usa kontrola_cargas (estado, cerrada_en, cerrada_por),
-- kontrola_verificaciones (estado, fin) y kontrola_actividad (request_id, detalle).
-- Requiere kontrola_puede_reabrir() y kontrola_puede_almacen(almacen).
-- No cambia políticas de administración ni de borrado.

begin;

create or replace function public.kontrola_reabrir_carga(
  p_codigo text,
  p_motivo text,
  p_request_id uuid
)
returns table(out_codigo text, out_estado text, out_reabierta_en timestamptz, out_ya_procesada boolean)
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_user uuid := auth.uid();
  v_now timestamptz := now();
  v_carga public.kontrola_cargas%rowtype;
  v_motivo text := btrim(coalesce(p_motivo, ''));
begin
  if v_user is null or not public.kontrola_usuario_activo() or not public.kontrola_puede_reabrir() then
    raise exception 'Usuario no autorizado para reabrir cargas' using errcode = '42501';
  end if;
  if p_request_id is null then
    raise exception 'Falta identificador de petición' using errcode = '22023';
  end if;
  if p_codigo is null or length(p_codigo) > 40 then
    raise exception 'Código de carga inválido' using errcode = '22023';
  end if;
  if char_length(v_motivo) < 10 then
    raise exception 'El motivo de la reapertura es obligatorio (mínimo 10 caracteres)' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('carga:' || p_codigo, 0));

  -- Idempotencia: una petición ya procesada devuelve el mismo resultado y no registra nada de nuevo.
  if exists (
    select 1 from public.kontrola_actividad a
    where a.request_id = p_request_id and a.codigo = p_codigo and a.tipo = 'carga_reabierta'
  ) then
    select c.* into v_carga from public.kontrola_cargas c where c.codigo = p_codigo;
    return query select v_carga.codigo, v_carga.estado, v_carga.actualizado_en, true;
    return;
  end if;

  select c.* into v_carga from public.kontrola_cargas c where c.codigo = p_codigo for update;
  if not found then
    raise exception 'La carga no está publicada' using errcode = '22023';
  end if;
  if not public.kontrola_puede_almacen(v_carga.almacen) then
    raise exception 'Acceso al almacén revocado' using errcode = '42501';
  end if;
  if v_carga.estado <> 'cerrada' then
    raise exception 'Solo se puede reabrir una carga cerrada' using errcode = '22023';
  end if;

  -- La verificación cerrada vuelve a estar en curso, para poder comprobarla otra vez.
  update public.kontrola_verificaciones v
     set estado = 'en_curso', fin = null
   where v.codigo = p_codigo and v.estado = 'finalizada';

  update public.kontrola_cargas c
     set estado = 'verificacion_en_curso', cerrada_en = null, cerrada_por = null, actualizado_en = v_now
   where c.codigo = p_codigo;

  insert into public.kontrola_actividad (codigo, almacen, tipo, actor_id, detalle, request_id)
  values (
    p_codigo,
    v_carga.almacen,
    'carga_reabierta',
    v_user,
    jsonb_build_object(
      'motivo', v_motivo,
      'cerrada_en_anterior', v_carga.cerrada_en,
      'cerrada_por_anterior', v_carga.cerrada_por
    ),
    p_request_id
  );

  return query select p_codigo, 'verificacion_en_curso'::text, v_now, false;
end;
$fn$;

revoke execute on function public.kontrola_reabrir_carga(text, text, uuid) from public, anon;
grant execute on function public.kontrola_reabrir_carga(text, text, uuid) to authenticated;

commit;
