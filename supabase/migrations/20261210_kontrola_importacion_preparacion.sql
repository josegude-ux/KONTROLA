-- VISURA 200 · importación única desde Preparación (decisión 000 CP000-050).
-- No cambia las funciones de Administración ni las políticas de borrado o administración.
-- Añade: reserva y publicación para responsable o administrador, y subida al bucket kontrola-pdfs.
-- Publicar exige COR_01_COR asignado expresamente en kontrola_usuario_almacenes.

begin;

-- 1) Reserva del PDF (mismo contrato que kontrola_reservar_importacion, pero para responsable).
create or replace function public.kontrola_reservar_importacion_preparacion(
  p_codigo text, p_hash text, p_archivo text, p_tamano bigint
)
returns table(out_id uuid, out_documento_ruta text, out_repetida boolean, out_estado text)
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_user uuid := auth.uid();
  v_existing public.kontrola_importaciones%rowtype;
  v_id uuid;
begin
  if v_user is null or not public.kontrola_puede_reabrir() then
    raise exception 'Solo responsable o administración puede importar' using errcode = '42501';
  end if;
  if p_codigo !~ '^LP[0-9]{2}-[0-9]{4,6}$' or p_hash !~ '^[a-f0-9]{64}$' or p_tamano <= 0 or p_tamano > 26214400 then
    raise exception 'Metadatos de importación inválidos' using errcode = '22023';
  end if;

  v_id := gen_random_uuid();
  insert into public.kontrola_importaciones (
    id, codigo, documento_hash, documento_ruta, archivo_nombre, archivo_tamano, creado_por, actualizado_por
  ) values (
    v_id, p_codigo, p_hash, 'documentos/' || p_codigo || '/' || p_hash || '.pdf', p_archivo, p_tamano, v_user, v_user
  )
  on conflict do nothing returning public.kontrola_importaciones.id into v_id;

  if v_id is null then
    select x.* into v_existing from public.kontrola_importaciones x where x.documento_hash = p_hash;
    if v_existing.id is null then
      raise exception 'No se ha podido resolver la importación duplicada' using errcode = '23505';
    end if;
    if v_existing.codigo <> p_codigo then
      raise exception 'Este PDF ya está asociado a otra carga (%)', v_existing.codigo using errcode = '22023';
    end if;
    out_id := v_existing.id; out_documento_ruta := v_existing.documento_ruta;
    out_repetida := true; out_estado := v_existing.estado;
    return next;
    return;
  end if;

  out_id := v_id;
  out_documento_ruta := 'documentos/' || p_codigo || '/' || p_hash || '.pdf';
  out_repetida := false;
  out_estado := 'reservada';
  return next;
end;
$fn$;

-- 2) Publicación desde Preparación, con las mismas comprobaciones que kontrola_publicar_importacion.
create or replace function public.kontrola_publicar_preparacion(
  p_importacion uuid, p_carga jsonb, p_hallazgos jsonb
)
returns table(out_codigo text, out_revision integer, out_almacen text)
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_user uuid := auth.uid();
  v_i public.kontrola_importaciones%rowtype;
  v_existing public.kontrola_cargas%rowtype;
  v_revision integer;
  v_almacen text;
  v_mixed text;
begin
  if v_user is null or not public.kontrola_puede_reabrir() then
    raise exception 'Solo responsable o administración puede publicar' using errcode = '42501';
  end if;

  select i.* into v_i from public.kontrola_importaciones i where i.id = p_importacion for update;
  if not found then
    raise exception 'Importación inexistente' using errcode = '22023';
  end if;
  if v_i.creado_por <> v_user then
    raise exception 'Solo quien importó el PDF puede publicarlo' using errcode = '42501';
  end if;

  -- Idempotencia: el mismo PDF ya publicado devuelve la revisión existente.
  if v_i.estado = 'publicada' then
    select r.revision, r.almacen into v_revision, v_almacen
    from public.kontrola_carga_revisiones r
    where r.importacion_id = v_i.id;
    out_codigo := v_i.codigo; out_revision := v_revision; out_almacen := v_almacen;
    return next;
    return;
  end if;
  if v_i.estado <> 'reservada' then
    raise exception 'La importación no está en estado reservada' using errcode = '22023';
  end if;

  if jsonb_typeof(p_carga) <> 'object' or jsonb_typeof(p_carga->'productos') <> 'array' or jsonb_typeof(p_hallazgos) <> 'array' then
    raise exception 'Contenido procesado inválido' using errcode = '22023';
  end if;

  v_almacen := upper(nullif(p_carga->>'almacen', ''));
  if v_almacen is distinct from 'COR_01_COR' then
    raise exception 'Desde Preparación solo se publica COR_01_COR' using errcode = '22023';
  end if;

  -- Asignación expresa: sin ella no se publica, aunque el rol lo permita.
  if not exists (
    select 1 from public.kontrola_usuario_almacenes ua
    where ua.usuario_id = v_user and ua.almacen = 'COR_01_COR' and ua.activo
  ) then
    raise exception 'El usuario no tiene asignado COR_01_COR' using errcode = '42501';
  end if;

  if exists (select 1 from jsonb_array_elements(p_hallazgos) h where h->>'severity' = 'error') then
    raise exception 'Persisten errores bloqueantes' using errcode = '22023';
  end if;

  if p_carga->>'codigo' is distinct from v_i.codigo or p_carga->>'almacen' is distinct from 'COR_01_COR'
    or jsonb_array_length(p_carga->'productos') = 0
    or nullif(p_carga->>'referencias', '')::integer is distinct from jsonb_array_length(p_carga->'productos')
    or coalesce(p_carga->>'actual_total', '') !~ '^[0-9]+([.][0-9]{1,3})?$'
    or coalesce(p_carga->>'declared_total', '') !~ '^[0-9]+([.][0-9]{1,3})?$'
    or abs((p_carga->>'actual_total')::numeric - (p_carga->>'declared_total')::numeric) > 0.000001
    or abs((p_carga->>'actual_total')::numeric - coalesce((
         select sum((p->>'qty')::numeric) from jsonb_array_elements(p_carga->'productos') p
       ), 0)) > 0.000001
    or coalesce(p_carga#>>'{parser_metadata,verified}', 'false') <> 'true'
    or exists (
      select 1 from jsonb_array_elements(p_carga->'productos') p
      where coalesce(p->>'sku', '') !~ '^PRD[0-9]{7}$'
        or coalesce(p->>'qty', '') !~ '^[0-9]+([.][0-9]{1,3})?$'
        or (p->>'qty')::numeric < 0
        or ((p->>'qty')::numeric > 0 and nullif(p->>'unit', '') is null)
    )
  then
    raise exception 'Los datos revisados no cumplen el contrato de publicación' using errcode = '22023';
  end if;

  -- Excepción a mixed_warehouse: solo si el bloque de Ferrol se ha omitido de forma visible.
  v_mixed := coalesce(p_carga#>>'{parser_metadata,mixed_warehouse}', 'false');
  if v_mixed = 'true' then
    if p_carga->>'bloque_omitido' is distinct from 'COR_02_NAR'
      or coalesce(p_carga->>'lineas_omitidas', '') !~ '^[0-9]+$'
      or nullif(p_carga->>'aviso', '') is null then
      raise exception 'Documento mixto sin bloque omitido declarado' using errcode = '22023';
    end if;
  elsif v_mixed <> 'false' then
    raise exception 'Marca de documento mixto no válida' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('carga:' || v_i.codigo, 0));
  select c.* into v_existing from public.kontrola_cargas c where c.codigo = v_i.codigo for update;
  if found and exists (select 1 from public.kontrola_preparaciones p where p.codigo = v_i.codigo) then
    raise exception 'No se sustituye un documento asociado a una carga iniciada' using errcode = '42501';
  end if;

  v_revision := coalesce(v_existing.revision, 0) + 1;
  if found then
    update public.kontrola_carga_revisiones r set vigente = false where r.codigo = v_i.codigo and r.vigente;
    update public.kontrola_cargas c set
      fecha = nullif(p_carga->>'fecha', '')::date,
      matricula = nullif(p_carga->>'matricula', ''),
      ruta = nullif(p_carga->>'ruta', ''),
      repartidor = nullif(p_carga->>'repartidor', ''),
      peso_kg = nullif(p_carga->>'peso_kg', '')::numeric,
      referencias = nullif(p_carga->>'referencias', '')::integer,
      productos = p_carga->'productos',
      documento_ruta = v_i.documento_ruta,
      documento_hash = v_i.documento_hash,
      publicado_por = v_user, publicado_en = now(),
      almacen = 'COR_01_COR', estado = 'publicada', revision = v_revision,
      hallazgos = p_hallazgos, correcciones = v_i.correcciones, actualizado_en = now()
    where c.codigo = v_i.codigo;
  else
    insert into public.kontrola_cargas (
      codigo, fecha, matricula, ruta, repartidor, peso_kg, referencias, productos,
      documento_ruta, documento_hash, publicado_por, almacen, estado, revision, hallazgos, correcciones
    ) values (
      v_i.codigo,
      nullif(p_carga->>'fecha', '')::date,
      nullif(p_carga->>'matricula', ''),
      nullif(p_carga->>'ruta', ''),
      nullif(p_carga->>'repartidor', ''),
      nullif(p_carga->>'peso_kg', '')::numeric,
      nullif(p_carga->>'referencias', '')::integer,
      p_carga->'productos',
      v_i.documento_ruta, v_i.documento_hash, v_user, 'COR_01_COR', 'publicada', v_revision,
      p_hallazgos, v_i.correcciones
    );
  end if;

  insert into public.kontrola_carga_revisiones (
    codigo, revision, importacion_id, documento_hash, documento_ruta, almacen,
    carga_datos, hallazgos, correcciones, publicada_por
  ) values (
    v_i.codigo, v_revision, v_i.id, v_i.documento_hash, v_i.documento_ruta, 'COR_01_COR',
    p_carga, p_hallazgos, v_i.correcciones, v_user
  );

  update public.kontrola_importaciones set
    estado = 'publicada', carga_datos = p_carga, hallazgos = p_hallazgos,
    almacen_detectado = 'COR_01_COR', publicado_en = now(),
    actualizado_por = v_user, actualizado_en = now(), error = null
  where id = v_i.id;

  insert into public.kontrola_actividad (codigo, almacen, tipo, actor_id, detalle, request_id)
  values (
    v_i.codigo, 'COR_01_COR', 'carga_publicada', v_user,
    jsonb_build_object('revision', v_revision, 'importacion_id', v_i.id, 'origen', 'preparacion',
                       'mixta', v_mixed = 'true'),
    null
  );

  out_codigo := v_i.codigo; out_revision := v_revision; out_almacen := 'COR_01_COR';
  return next;
end;
$fn$;

revoke execute on function public.kontrola_reservar_importacion_preparacion(text, text, text, bigint) from public, anon;
grant execute on function public.kontrola_reservar_importacion_preparacion(text, text, text, bigint) to authenticated;
revoke execute on function public.kontrola_publicar_preparacion(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.kontrola_publicar_preparacion(uuid, jsonb, jsonb) to authenticated;

-- 3) Subida del PDF al bucket kontrola-pdfs: aditiva, solo para la reserva propia en estado reservada.
create policy kontrola_pdf_subida_preparacion on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'kontrola-pdfs'
    and exists (
      select 1 from public.kontrola_importaciones i
      where i.documento_ruta = objects.name
        and i.estado = 'reservada'
        and i.creado_por = (select auth.uid())
        and public.kontrola_puede_reabrir()
    )
  );

commit;
