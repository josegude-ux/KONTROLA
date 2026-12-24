-- VISURA PREPARA · Carga que se vuelve a subir con otro PDF: también recibe su fila de tiempos.
-- Antes la fila (espejo) solo se creaba al publicar por primera vez. Al volver a subirla cambiaba la huella
-- del PDF, no se creaba la nueva fila y no se podía asignar ni controlar
-- («Esta carga coincide exactamente con una carga central»; LP26-24062, 24/12/2026).
-- No borra ni modifica ninguna fila existente. Se puede ejecutar más de una vez sin efecto.
begin;

create or replace trigger visura_p3_espejo_publicada
  after insert or update of documento_hash on public.kontrola_cargas
  for each row execute function public.visura_p3_espejo_carga_publicada();

-- Crear la fila que falte en las cargas ya publicadas.
insert into public.visura_p3_cargas
  (almacen, codigo, pdf_hash, peso_kg, referencias, ruta, matricula, estado, creado_por)
select k.almacen, k.codigo, k.documento_hash, k.peso_kg, k.referencias,
       left(coalesce(k.ruta, ''), 120), left(coalesce(k.matricula, ''), 40), 'sin_iniciar', k.publicado_por
from public.kontrola_cargas k
where k.almacen is not null
on conflict (almacen, codigo, pdf_hash) do nothing;

commit;
