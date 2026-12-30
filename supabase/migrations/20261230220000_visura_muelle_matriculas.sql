-- VISURA PREPARA 0.3.154 · Checks de la pantalla «Matrículas» (OK de Jose 30/12/2026, tarjeta de decisión).
-- Se aplica en Supabase control-cargas-movil por el editor SQL: NO figura en
-- supabase_migrations.schema_migrations. NO volver a aplicar en producción.
-- Una fila = esa carga está hecha para ese usuario; al desmarcar se borra la fila.
-- Solo administración, y cada usuario únicamente ve y cambia sus propias filas.
-- Tabla NUEVA: no cambia tablas, políticas ni funciones existentes.
begin;

create table public.visura_muelle_checks (
 usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 codigo text not null check (codigo ~ '^[A-Z]{1,4}[0-9]{2}-[0-9]{3,8}$'),
 hecha_en timestamptz not null default clock_timestamp(),
 primary key (usuario_id,codigo)
);

alter table public.visura_muelle_checks enable row level security;
revoke all on public.visura_muelle_checks from public,anon,authenticated;
grant select,delete on public.visura_muelle_checks to authenticated;
grant insert (codigo) on public.visura_muelle_checks to authenticated;

create policy visura_muelle_checks_leer on public.visura_muelle_checks for select to authenticated
 using (usuario_id=(select auth.uid()) and (select public.kontrola_es_administrador()));
create policy visura_muelle_checks_marcar on public.visura_muelle_checks for insert to authenticated
 with check (usuario_id=(select auth.uid()) and (select public.kontrola_es_administrador()));
create policy visura_muelle_checks_desmarcar on public.visura_muelle_checks for delete to authenticated
 using (usuario_id=(select auth.uid()) and (select public.kontrola_es_administrador()));

commit;
