-- VISURA 200 · rol «responsable» (decisión 000 CP000-048).
-- Opción B ampliada: el rol «responsable» puede reabrir cargas cerradas.
-- No concede gestión de usuarios ni borrado de cargas o PDF: esas políticas siguen
-- exigiendo «administrador» (es_administrador / rol = 'administrador') y no se tocan.

begin;

-- 1) Valores permitidos del rol.
alter table public.usuarios_app drop constraint if exists usuarios_app_rol_check;
alter table public.usuarios_app
  add constraint usuarios_app_rol_check
  check (rol = any (array['administrador'::text, 'responsable'::text, 'operario'::text]));

-- 2) Que el responsable pueda entrar, igual que el operario y el administrador.
create or replace function public.kontrola_usuario_activo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.usuarios_app u
    where u.id = (select auth.uid()) and u.activo = true
      and u.rol in ('operario', 'responsable', 'administrador')
  );
$$;

create or replace function public.kontrola_mi_perfil()
returns table(id uuid, nombre text, rol text, activo boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.nombre::text, u.rol::text, u.activo
  from public.usuarios_app u
  where u.id = (select auth.uid()) and u.activo
    and u.rol in ('operario', 'responsable', 'administrador');
$$;

-- 3) Permiso de reapertura: solo responsable o administrador activos.
create or replace function public.kontrola_puede_reabrir()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.usuarios_app u
    where u.id = (select auth.uid()) and u.activo = true
      and u.rol in ('responsable', 'administrador')
  );
$$;

revoke execute on function public.kontrola_puede_reabrir() from public, anon;
grant execute on function public.kontrola_puede_reabrir() to authenticated;

commit;
