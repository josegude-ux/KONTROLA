-- Regla nueva: cada carga publicada tiene una única fila de tiempos (espejo), creada al publicarla.
-- Los dispositivos siguen sin poder crear copias de cargas publicadas: visura_p3_registrar_copia no cambia.
-- Así los tiempos de cada carga publicada son únicos y los ven todos los dispositivos.

begin;

create or replace function public.visura_p3_espejo_carga_publicada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.almacen is null then
    return new;
  end if;
  insert into public.visura_p3_cargas
    (almacen, codigo, pdf_hash, peso_kg, referencias, ruta, matricula, estado, creado_por)
  values
    (new.almacen, new.codigo, new.documento_hash, new.peso_kg, new.referencias,
     left(coalesce(new.ruta, ''), 120), left(coalesce(new.matricula, ''), 40), 'sin_iniciar', new.publicado_por)
  on conflict (almacen, codigo, pdf_hash) do nothing;
  return new;
end;
$$;

revoke all on function public.visura_p3_espejo_carga_publicada() from public, anon, authenticated;

drop trigger if exists visura_p3_espejo_publicada on public.kontrola_cargas;
create trigger visura_p3_espejo_publicada
  after insert on public.kontrola_cargas
  for each row execute function public.visura_p3_espejo_carga_publicada();

-- Cargas publicadas antes de esta regla: crear su fila de tiempos una sola vez.
insert into public.visura_p3_cargas
  (almacen, codigo, pdf_hash, peso_kg, referencias, ruta, matricula, estado, creado_por)
select k.almacen, k.codigo, k.documento_hash, k.peso_kg, k.referencias,
       left(coalesce(k.ruta, ''), 120), left(coalesce(k.matricula, ''), 40), 'sin_iniciar', k.publicado_por
from public.kontrola_cargas k
where k.almacen is not null
on conflict (almacen, codigo, pdf_hash) do nothing;

commit;
