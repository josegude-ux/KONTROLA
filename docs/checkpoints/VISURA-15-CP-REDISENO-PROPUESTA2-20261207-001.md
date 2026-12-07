# VISURA 15 · PREPARA ALMACÉN · CP-REDISENO-PROPUESTA2-20261207-001

- Fecha: 2026-12-07
- Estado: LAB implementado; validación automatizada pendiente de ejecución observada
- Repositorio: josegude-ux/KONTROLA
- Rama: `lab/visura15-redisenio-propuesta2-20261207`
- Base recuperada: `main` HEAD `6db93222f12d186321396f579aa898390cf59491`
- Versión de aplicación recuperada: `0.3.58` (sin bump; no publicar)
- Primer commit de implementación: `93176e185b1c9d79613c4441ac419b758bf1bd9a`
- Commit del registro inicial del checkpoint: `94da62c4281fdecf9093e93ea49bdf3f6d65df55`; HEAD LAB posterior incluye la ampliación de tabla operativa y aserciones visuales.

## Alcance implementado
- Cabecera VISURA PREPARA compacta y fija.
- Tabla operativa compacta en escritorio (hoja/peso, datos logísticos, estado/acciones); se transforma en tarjetas táctiles en móvil.
- Indicadores de cargas locales, referencias, kg e incidencias.
- Panel de preparación/planificación a la izquierda y resumen diario a la derecha en escritorio.
- Vista de una columna en móvil.
- Contadores CORUÑA y FERROL independientes derivados del destino operativo existente (destino o identificación CR/FR); no se infiere desde el texto libre de ruta.
- Filtros, estados, selección múltiple y acciones de impresión conservan sus IDs y manejadores actuales.
- Se preservan importación PDF, parsing, cálculos, listados, histórico y persistencia existentes.
- No se ha modificado código de PREPARA TANQUES ni otros módulos.

## Persistencia y datos
- Sin cambios en claves de localStorage.
- Sin cambios en bases/almacenes IndexedDB.
- No se ha migrado, borrado ni escrito ningún dato real del usuario.
- Las pruebas usan únicamente datos sintéticos.

## Archivos modificados/añadidos
- `control-cargas-prueba3.html`: estructura y CSS de la propuesta 2; contador de incidencias y contadores de destino.
- `tests/visura15-propuesta2.spec.mjs`: pruebas de distribución, tabla/tarjetas, indicadores, filtros, selección y conservación exacta de localStorage.
- `playwright.visura15-propuesta2.config.mjs`: matriz Chromium/WebKit.
- `.github/workflows/visura15-propuesta2-lab.yml`: regresión Node y navegador; publica capturas como artefacto cuando se ejecute.
- `docs/checkpoints/VISURA-15-CP-REDISENO-PROPUESTA2-20261207-001.md`: este checkpoint.

## Verificación
- Recuperación de rama, HEAD, versión y código: PASS.
- Aislamiento en rama LAB: PASS.
- Comprobación estructural de los contenedores de dos columnas y cierre del bloque de planificación: PASS.
- Pruebas automáticas escritas para Chromium y WebKit, escritorio 1440 px y móvil 390 px: PREPARADAS. GitHub Actions no ha devuelto ninguna ejecución asociada a la rama; por tanto, NO EJECUTADAS/NO OBSERVADAS.
- Importación PDF, procesamiento real de PDF, impresión física y IndexedDB en navegador: pendientes de regresión ejecutada.
- Capturas comparativas: pendientes; el test crea `visura15-desktop.png` y `visura15-mobile.png` y el workflow está configurado para adjuntar `artifacts/` como artefacto, pero no existe ejecución CI observada.
- Drive: NO SINCRONIZADO (no se ha confirmado acceso autorizado).

## Límites de seguridad
- No se ha tocado `main`.
- No se ha creado PR ni merge.
- No se ha publicado ni desplegado.
- No se ha tocado PREPARA TANQUES ni otros módulos.

## Siguiente paso
Ejecutar el workflow de LAB y revisar PASS/FAIL, capturas y regresiones. Corregir cualquier fallo en esta misma rama. Solo después de validar la homologación completa, presentar recomendación de publicación; esta autorización no permite publicar.


## Revisión de continuidad · 2026-12-07 20:47 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN.
- ID de orden: no consta un identificador explícito en la orden original; se conserva el identificador de checkpoint existente y no se crea un ID de orden nuevo.
- Actuación: inspección del workflow, configuración Playwright, fixtures sintéticos y selectores del rediseño.
- Estado: LAB conservado; pruebas de navegador NO EJECUTADAS.
- Evidencia: el workflow `.github/workflows/visura15-propuesta2-lab.yml` está en la rama LAB, pero no figura en el catálogo de workflows de la rama predeterminada `main`; la consulta de ejecuciones para HEAD `9f2e72e4360ceaf19a374cbb1978e23c4a7deec1` devuelve cero ejecuciones `push`. La consulta del workflow por nombre devuelve 404. La rama `main` conserva su conjunto de workflows previo; no se modificó.
- Diagnóstico: no se dispone de una vía autorizada desde las herramientas conectadas para despachar manualmente un workflow que no está registrado en `main`. No se altera `main`, no se abre PR y no se cambia el alcance para forzar CI.
- Pruebas: revisados estáticamente fixture, clave localStorage, contadores CORUÑA/FERROL y orden responsive. Esto NO sustituye ejecución Chromium/WebKit. Persisten pendientes regresión PDF/impresión e IndexedDB real.
- Capturas: no generadas; sin ejecución de Playwright.
- Evidencia Drive: NO SINCRONIZADO.
- Checkpoint: actualización documental del checkpoint existente; no crea un ID nuevo.
- Siguiente paso: requiere habilitar la ejecución CI desde el flujo de integración autorizado (p. ej., autorización expresa para añadir el disparador necesario en `main` o para abrir un PR de validación). Hasta entonces, mantener NO GO de publicación.
