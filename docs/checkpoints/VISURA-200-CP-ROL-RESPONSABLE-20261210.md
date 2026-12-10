# VISURA 200 · Checkpoint: rol «responsable» (decisión 000 CP000-048)

- Migración aplicada en Supabase: `20261210205721` (`kontrola_rol_responsable`), proyecto `control-cargas-movil` (`oevetnszmfxeukcncwji`).
- Hora de aplicación: 20:57 UTC (21:57, Europe/Madrid), según el identificador de la migración.
- Publicación: PR #148 fusionada en `main` como `3b3578a`.
- Archivo de migración en el repositorio: `supabase/migrations/20261210_kontrola_rol_responsable.sql`.

## Autorizaciones literales

1. `AUTORIZO: crear en el proyecto control-cargas-movil de Supabase una columna de rol (responsable u operario) en usuarios_app, con migración registrada.`
   Esta autorización fue previa. Al comprobar el servidor, la columna `rol` ya existía con valores «administrador» y «operario», así que no se aplicó nada con ella.
2. `AUTORIZO: aplicar en el proyecto control-cargas-movil de Supabase la migración 20261210_kontrola_rol_responsable.sql.`
   Es la que se aplicó.
3. `AUTORIZO: fusionar y publicar la rama lab/200-rol-responsable-20261210 en main.`
   `Acepto publicar sin homologar en el iPhone.`

## Prueba en PostgreSQL desechable

Versión 16, base de datos local temporal, usuarios ficticios. Todas las comprobaciones pasaron:

- Antes de la migración, el rol «responsable» no se admite.
- Tras la migración, el CHECK admite «administrador», «responsable» y «operario», y rechaza valores no válidos.
- El responsable entra, reabre y su perfil aparece con rol «responsable». No figura como administrador.
- El responsable no modifica usuarios ni borra cargas o PDF (las políticas reales siguen exigiendo administrador).
- El operario entra, pero no reabre.
- anon no ejecuta la función de reapertura.

## Estado

- Rama local `lab/200-reabrir-carga-20261210`: reapertura de cargas cerradas, pendiente de aplicar y de publicar.

## Reapertura de cargas (decisión 000 CP000-049)

- Migración aplicada en Supabase: `kontrola_reabrir_carga` (archivo `supabase/migrations/20261210_kontrola_reabrir_carga.sql`).
- Hora de aplicación: 22:20 (Europe/Madrid), según el mensaje de autorización.
- Autorizaciones literales:
  - `AUTORIZO: aplicar en el proyecto control-cargas-movil de Supabase la migración 20261210_kontrola_reabrir_carga.sql.`
  - `AUTORIZO: fusionar y publicar la rama lab/200-reabrir-carga-20261210 en main.` + `Acepto publicar sin homologar en el iPhone.`
- Publicación: PR #149 fusionada en `main` como `413a8c0`.
- Pantalla: PR #150 (botón Reabrir en Verificación física, `46ea0a2`).
