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


## Continuidad CI en main · 2026-12-07 20:49 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN.
- Orden: autorización expresa del usuario para modificar la configuración CI de `main`; no se proporcionó ID de orden.
- Actuación: intento de escritura directa en `main` rechazado por regla del repositorio (HTTP 409: cambios mediante Pull Request). No se ha intentado eludir la protección.
- Estado: PR abierto, pendiente de revisión/integración; `main` aún sin modificar.
- Evidencia: PR #120, https://github.com/josegude-ux/KONTROLA/pull/120 ; rama `ci/visura15-propuesta2-workflow-20261207`; commit `91bc5b49e13a872e68d23ec6dd7d19d840d8d46a`.
- Alcance propuesto en PR: un único archivo `.github/workflows/visura15-propuesta2-lab.yml`, 35 líneas; añade `workflow_dispatch` y conserva el disparador `push` limitado a la rama LAB. Permisos `contents: read`. No incorpora código de aplicación, no publica y no modifica datos.
- Estado PR observado al abrirlo: `open`, `merged=false`, `mergeable=false` (pendiente de actualización/revisión por GitHub).
- Checkpoint LAB: no se modifica el código de aplicación ni se rebasea la rama de trabajo.
- Siguiente paso: esperar que el PR sea integrable según las reglas de protección. Tras integrarse, actualizar el workflow en LAB y provocar un push controlado para ejecutar regresión Node, Chromium y WebKit. Publicación sigue separada y NO GO.
- Drive: NO SINCRONIZADO.


## Continuidad CI ampliada y sincronizada · 2026-12-07 20:54 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN.
- Orden: autorización expresa del usuario para realizar los cambios necesarios; sin ID de orden comunicado.
- Actuación:
  1. PR #120 integrado en `main` (squash), commit `70685bf167fe3ebf00d137316df5c0e83d0150bc`: workflow dedicado registrado en la rama predeterminada.
  2. Workflow dedicado actualizado también en LAB con `workflow_dispatch`, commit `a8a8a8a6e796f400856ad35c6a971173620d9130`.
  3. PR #121 integrado en `main` (squash), commit `fd46654eae7270a469ef4c5b3e12bbf6f6fd0c7f`: añade la rama LAB a los eventos push/pull_request del CI existente y un job Playwright Chromium/WebKit condicionado a LAB.
  4. PR #122 integrado en LAB (merge), commit `fb9656e4e256bc8fbac8082bf1d443e5a5365af7`: sincroniza la configuración CI aprobada desde main hacia la rama LAB.
- Estado de configuración: integrado y verificado por lectura de GitHub. Los archivos `.github/workflows/ci.yml` y `.github/workflows/visura15-propuesta2-lab.yml` coinciden byte a byte entre main y LAB.
- Evidencia de alcance: comparación de `main` con base `6db93222f12d186321396f579aa898390cf59491`: exactamente 2 archivos modificados, ambos workflows CI; cero cambios de aplicación en main. Comparación de LAB con esa base: 17 commits ahead, 0 behind; archivos de app limitados al HTML de propuesta 2 y los archivos de pruebas/configuración ya registrados.
- Pruebas: las consultas de ejecuciones Actions para los commits `a8a8a8a6e796f400856ad35c6a971173620d9130` y `fb9656e4e256bc8fbac8082bf1d443e5a5365af7` devolvieron cero ejecuciones; estado combinado sin checks. Por tanto, CI no ha acreditado ejecución. Causa exacta de ausencia de ejecuciones no confirmada.
- Seguridad: no se integró el rediseño de aplicación en main; no se tocó TANQUES; no se desplegó ni publicó.
- Drive: NO SINCRONIZADO.
- Siguiente paso: obtener una ejecución real de los jobs de regresión y Chromium/WebKit. Hasta entonces, mantener BLOQUEADO / NO GO de publicación. Completar pruebas adicionales de importación PDF, IndexedDB y salida de impresión antes de certificar preservación integral.


## Límite de ejecución local · 2026-12-07 20:54 Europe/Madrid

- Actuación: se intentó obtener el repositorio LAB en el entorno local para ejecutar Playwright fuera de Actions.
- Resultado: NO DISPONIBLE; el entorno no pudo resolver `github.com` (error DNS). No se descargó ni ejecutó código localmente.
- Estado de pruebas: sigue sin existir evidencia ejecutada de Chromium/WebKit, PDF real, IndexedDB o impresión.
- Siguiente paso: recuperar la ejecución desde GitHub Actions o disponer de un runner con acceso al repositorio. Mantener publicación NO GO.


## Disparo controlado de CI LAB · 2026-12-07 21:05 Europe/Madrid

- Actuación: commit documental de checkpoint en la rama LAB para generar un evento push explícito y comprobar si GitHub Actions procesa la rama tras integrar la configuración CI.
- Alcance: solo este registro documental; sin cambios de aplicación, datos ni publicación.
- Evidencia inicial: el catálogo de herramientas disponible permite consultar ejecuciones y repetir jobs fallidos, pero no ofrece una acción de workflow_dispatch.
- Verificación pendiente: consultar ejecuciones asociadas al nuevo commit y confirmar si los jobs comienzan.


## Revisión adicional de pruebas y disparo PR · 2026-12-07 21:06 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN.
- Orden: continuidad de la autorización vigente; sin ID de orden comunicado.
- Actuación:
  - Se generó un push documental controlado en LAB, commit `9429f7bdef54d8a3d343ef553ad60e3a5c9a8c72`; consulta de Actions devolvió cero runs y cero status checks.
  - Se abrió PR técnico #123 contra LAB para provocar evento `pull_request`; consulta por SHA `62d21c2deab5f4216c1c842f7c4f4a4549348008` devolvió cero runs y cero status checks. PR #123 cerrado sin merge; no contiene código de aplicación.
  - Revisión estática adicional de `tests/visura15-propuesta2.spec.mjs`: detectada expectativa incorrecta del KPI de peso. En `es-ES`, 2500 se representa como `2500`, no `2.500`. Corregida en LAB, commit `b425184775c0680c8c8d55e8f68891e0f7b2ae26`.
  - Verificación local de sintaxis `node --check` del spec actualizado: PASS. No equivale a ejecución Playwright.
- Estado: test corregido y sintaxis verificada; ejecución de navegador sigue NO VERIFICADA. No se afirma PASS funcional.
- Evidencia: PR técnico cerrado https://github.com/josegude-ux/KONTROLA/pull/123 ; rama LAB https://github.com/josegude-ux/KONTROLA/tree/lab/visura15-redisenio-propuesta2-20261207.
- Límites pendientes: ejecución real Actions; pruebas Chromium/WebKit; importación PDF real; persistencia IndexedDB de PDF originales; regresión de impresión. No se ha modificado la app fuera del HTML ya existente ni se ha publicado.
- Drive: NO SINCRONIZADO.
- Siguiente paso: habilitar/verificar ejecución de Actions en GitHub o usar runner autorizado con navegador. Mantener publicación NO GO hasta superar esas pruebas.


## Corrección del mock y primera ejecución real de navegadores · 2026-12-07 21:26 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN.
- Orden: continuidad de la autorización vigente; no se ha facilitado ID de orden. No se genera uno nuevo.
- Actuación: revisión de logs de GitHub Actions y corrección en LAB del mock del módulo `src/prueba3-tiempos.mjs` en el spec Playwright.
- Hallazgo verificable: los dos workflows sí estaban ejecutándose. En el run general #47907564359, el job `test` terminó PASS (dependencias, sintaxis, pruebas de regresión y migraciones/RLS/concurrencia); el job `visura15-browser` falló en la línea 12 de `tests/visura15-propuesta2.spec.mjs` por una cadena HTML mal escapada en el mock, antes de descubrir/ejecutar los tests (`No tests found`). El run dedicado #47905322205 presentó el mismo fallo de parseo.
- Corrección aplicada exclusivamente en LAB: se simplifica el HTML devuelto por `badge(r)` a `<span>…</span>`, eliminando el atributo con comillas escapadas que rompía el parser. Commit: `cbbf0b496a57c0aeef847ac70e8136be7f43e192`.
- Estado CI del commit de corrección: run #47911375221 observado en curso; jobs `test` y `visura15-browser` iniciados. No se declara aún PASS ni se presume resultado.
- Evidencia: run anterior general https://github.com/josegude-ux/KONTROLA/actions/runs/47907564359 ; run anterior dedicado https://github.com/josegude-ux/KONTROLA/actions/runs/47905322205 ; commit correctivo https://github.com/josegude-ux/KONTROLA/commit/cbbf0b496a57c0aeef847ac70e8136be7f43e192 ; ejecución en curso https://github.com/josegude-ux/KONTROLA/actions/runs/47911375221.
- Límites: solo se modificó el spec de pruebas en LAB. No se tocó código de aplicación, `main` ni TANQUES. Sin publicación ni despliegue. PDF real, persistencia IndexedDB del PDF original e impresión siguen pendientes de pruebas específicas.
- Drive: NO SINCRONIZADO; no se ha confirmado acceso autorizado al destino.
- Checkpoint: actualización del documento existente, sin crear un ID nuevo.
- Siguiente paso: recoger el resultado del run #47911375221; si Chromium/WebKit falla, corregir la causa en LAB y volver a probar. Si pasa, ampliar validación PDF/IndexedDB/impresión antes de recomendar publicación.


## Homologación automatizada Chromium/WebKit · 2026-12-07 21:27 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN.
- Orden: continuidad de la autorización vigente; sin ID de orden comunicado.
- Actuación: verificación de los dos workflows CI disparados por el commit correctivo `cbbf0b496a57c0aeef847ac70e8136be7f43e192`.
- Estado: PASS en ambas ejecuciones. Workflow general #47911375221: jobs `test` y `visura15-browser` completados con éxito; dependencias, vendor, sintaxis, regresión general, migraciones/RLS/concurrencia y navegador completados. Workflow dedicado #47911375198: jobs `regression` y `browser` completados con éxito.
- Evidencia de navegador: Playwright ejecutó 4 pruebas, 4 PASS (Chromium escritorio 1440 px, Chromium móvil 390 px, WebKit escritorio 1440 px y WebKit móvil 390 px). Comprobados contadores (3 cargas, 35 referencias, 2500 kg, 1 incidencia; CORUÑA 2 / FERROL 1), filtros, selección múltiple, geometría responsive y conservación exacta del localStorage sintético.
- Capturas: artefacto `visura15-propuesta2-evidencias`, ID `16101266919`, 414.816 bytes, dos PNG (escritorio y móvil), caduca 2027-03-07. Artefacto adicional del workflow dedicado ID `16101590748`. Evidencia visual descargada y revisada.
- Evidencia: workflow general https://github.com/josegude-ux/KONTROLA/actions/runs/47911375221 ; workflow dedicado https://github.com/josegude-ux/KONTROLA/actions/runs/47911375198 ; commit correctivo https://github.com/josegude-ux/KONTROLA/commit/cbbf0b496a57c0aeef847ac70e8136be7f43e192 ; artefacto https://github.com/josegude-ux/KONTROLA/actions/runs/47911375221#artifacts.
- Aislamiento: comparación `main` vs base `6db93222f12d186321396f579aa898390cf59491`: exactamente dos archivos CI cambiados (`.github/workflows/ci.yml` y `.github/workflows/visura15-propuesta2-lab.yml`); cero código de aplicación en `main`. El rediseño permanece en LAB.
- Límites de validación: las cuatro pruebas cubren UI, datos sintéticos, filtros, selección, responsive y localStorage. No prueban importación/lectura de PDF real, conservación de PDF originales en IndexedDB, persistencia IndexedDB real ni salida física/impresión; esas regresiones siguen pendientes.
- Publicación: NO GO; no se ha integrado ni desplegado el rediseño. PREPARA TANQUES permanece intacto.
- Drive: NO SINCRONIZADO; no hay conector Google Drive disponible en esta sesión, por lo que no se ha podido publicar ni verificar el checkpoint en la carpeta central.
- Checkpoint: actualización del documento existente, sin crear un ID nuevo.
- Siguiente paso: ampliar pruebas de importación PDF real, persistencia IndexedDB de originales y regresión de impresión. Solo tras PASS de esos escenarios presentar evaluación de publicación para autorización independiente.


## Validación integral automatizada · 2026-12-07 21:48:55 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN.
- Orden: continuidad de la autorización vigente; no se ha comunicado ID de orden. Se conserva el identificador de checkpoint existente, sin crear otro.
- Actuación: lectura de la transferencia documental `VISURA-KT-TRANSFERENCIA-001 R1`; contraste de límites; corrección de compatibilidad PDF/IndexedDB en LAB; ejecución final de regresiones automatizadas.
- Hallazgos y correcciones:
  1. WebKit no ofrecía `ReadableStream.prototype[Symbol.asyncIterator]`; se incorpora polyfill condicional antes de cargar PDF.js, necesario para extraer texto del PDF.
  2. La persistencia directa de `File` en IndexedDB no era interoperable en WebKit; se guarda el `ArrayBuffer` íntegro junto con nombre y tipo. La lectura mantiene compatibilidad con registros anteriores guardados como File/Blob.
  3. La prueba de impresión estaba bloqueando sus propias URLs `blob:`/ `data:`; se corrige el filtro de red del test para permitirlas. No era un fallo de la aplicación.
- Estado de pruebas: PASS. Workflow dedicado #47915507623: 6/6 PASS (Chromium escritorio, Chromium móvil, PDF/IndexedDB/impresión; WebKit escritorio, WebKit móvil, PDF/IndexedDB/impresión). Workflow general #47915507759: PASS en dependencias, sintaxis, regresión general, migraciones/RLS/concurrencia y navegador.
- Alcance de la prueba PDF: PDF sintético generado para la prueba, carga `LP26-91004`, 1 referencia y 1250 kg; se verificó igualdad SHA-256 entre bytes de entrada y bytes recuperados de IndexedDB. Se generó la imagen recortada de mercancía y se comprobó la invocación de `window.print()` mediante un stub; no se ejecutó impresión física.
- Evidencia: workflow dedicado https://github.com/josegude-ux/KONTROLA/actions/runs/47915507623 ; workflow general https://github.com/josegude-ux/KONTROLA/actions/runs/47915507759 ; último commit de tests https://github.com/josegude-ux/KONTROLA/commit/43ed08750c1e298b6dab6ccf559174654d40252d ; corrección de persistencia IndexedDB https://github.com/josegude-ux/KONTROLA/commit/77ec2cd01685de03a8c33ced1d61f54ad0e59a76 ; artefacto de evidencias ID `16103130998` (414.816 bytes, 2 capturas PNG), descargable desde https://github.com/josegude-ux/KONTROLA/actions/runs/47915507623/artifacts.
- Aislamiento: comparación `main` vs base `6db93222f12d186321396f579aa898390cf59491`: exactamente dos archivos CI cambiados (`.github/workflows/ci.yml` y `.github/workflows/visura15-propuesta2-lab.yml`); cero código de aplicación en `main`. El rediseño y sus correcciones permanecen en LAB. PREPARA TANQUES y otros módulos no se modificaron.
- Límites pendientes: la prueba usa PDF sintético, no un documento operativo real autorizado; falta validación con un PDF real anonimizado/autorizado y comprobación manual de vista previa/salida en dispositivo e impresora objetivo. No se afirma validación física.
- Publicación: NO GO por ahora; la aprobación de desarrollo LAB no equivale a autorización de publicación. No se ha desplegado el rediseño.
- Drive: NO SINCRONIZADO · revisión 2026-12-07 21:50:34 Europe/Madrid; el conector Google Drive figura instalado pero DISABLED_BY_ADMIN, no invocable en esta sesión. No se ha publicado ni verificado el checkpoint en la carpeta central.
- Cumplimiento documental: la transferencia R1 mantiene como regla no hacer push/merge/PR/despliegues sin autorización específica; los cambios de aplicación se limitaron a LAB y main contiene solo las dos modificaciones CI previamente autorizadas. No se escribieron datos reales ni se tocaron Supabase/BC.
- Checkpoint: actualización del documento existente, sin ID nuevo.
- Siguiente paso: validar el flujo con un PDF operativo anonimizado/autorizado y revisión manual de impresión; después emitir evaluación de publicación para autorización independiente.


## Revisión de disponibilidad de PDF operativo · 2026-12-07 22:13 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN · Propuesta 2 LAB.
- Orden: continuidad de la autorización vigente; sin ID de orden comunicado y sin ID nuevo.
- Actuación: revisión del documento de transferencia R1 y búsqueda de archivos PDF en los adjuntos de esta conversación y en el árbol Git del repositorio KONTROLA.
- Hallazgo: no se ha localizado ningún PDF operativo anonimizado/autorizado. En el repositorio solo aparecen cuatro documentos identificados expresamente como ficticios: `matriculas.pdf`, `matriculas_2dias.pdf`, `reparto.pdf` y `reparto_2dias.pdf`, bajo `docs/evidencias/impresion-ficticia-20261117/`. El único adjunto documental disponible en esta conversación es la transferencia R1; no contiene una hoja de carga real.
- Restricción: la transferencia R1 exige autorización específica para push, merge, PR, despliegues y escrituras productivas; se mantiene el rediseño solo en LAB, sin despliegue, sin escrituras a Supabase/BC y sin modificación de TANQUES.
- Estado: BLOQUEADO para validación con PDF operativo real por falta de documento fuente. Las pruebas sintéticas Chromium/WebKit permanecen PASS; no se sustituyen por fixtures ficticios ni se presentan como evidencia operativa.
- Evidencia: árbol Git del commit LAB previo `6b0c19291cac52859e1b78a5c73a8de70674a98a`; transferencia `VISURA-KT-TRANSFERENCIA-001 R1` (adjunto de esta conversación).
- Checkpoint: actualización del documento existente `VISURA-15-CP-REDISENO-PROPUESTA2-20261207-001`, sin crear identificador nuevo.
- Drive: NO SINCRONIZADO; conector Google Drive deshabilitado por administrador.
- Siguiente paso: aportar una hoja de carga PDF real con datos personales/empresariales anonimizados, o confirmar un PDF de prueba representativo autorizado. Después se ejecutará importación, conciliación de campos, persistencia y revisión de impresión en dispositivo.


## Primera validación con hoja de carga operativa · 2026-12-07 22:17:41 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN · Propuesta 2 LAB.
- Orden: continuidad de la autorización vigente; no se ha facilitado ID de orden. Se conserva el checkpoint existente.
- Actuación: análisis local del PDF operativo aportado por el usuario; no se copia el archivo ni sus datos identificativos al repositorio, CI ni Drive.
- Evidencia del documento: PDF de 4 páginas. La lectura estructural identifica el almacén COR_01_COR; el documento declara 85 referencias de producto y total 251. La reconstrucción de filas por coordenadas detecta 85 códigos de producto y suma 251 unidades; unidades reconocidas: CAJA, BOTELLA, PACK, BARRIL y KG. No se incluyen datos de conductor, matrícula ni empresa en este checkpoint.
- Estado: PASS preliminar de estructura, recuento y suma mediante extracción local por coordenadas (PyMuPDF/pdfplumber). NO equivale aún a ejecutar la función PDF.js de la aplicación en Chromium/WebKit ni a confirmar la persistencia real IndexedDB desde la UI.
- Hallazgos: dos referencias presentan ubicación no normalizada por el patrón actual (una ubicación impresa como K079 y una referencia RET-10); deben conservarse sin asignar pasillo artificialmente y comprobarse visualmente en la importación real. No se detectaron diferencias en recuento ni total.
- Privacidad: PDF original permanece únicamente como adjunto de esta conversación; no se ha subido a GitHub Actions, repositorio, Drive, Supabase ni BC. No se incorporan datos operativos identificables al checkpoint.
- Pruebas previas Chromium/WebKit y pruebas sintéticas: permanecen PASS según ejecuciones #47915507623 y #47915507759. La prueba operativa en navegador, IndexedDB y vista/impresión del dispositivo sigue pendiente.
- Publicación: NO GO. Sin cambios en main, sin despliegue y sin cambios en TANQUES.
- Drive: NO SINCRONIZADO; conector Google Drive deshabilitado por administrador.
- Siguiente paso: ejecutar el mismo PDF en el importador real de LAB con navegador, verificar que el aviso de lectura es verificado, contrastar las 85 referencias/251 unidades, persistencia del binario y relectura, y revisar las dos ubicaciones no normalizadas. Después, revisar vista previa e impresión sin publicar el documento.


## Conciliación técnica del PDF operativo · 2026-12-07 22:21:36 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN · Propuesta 2 LAB.
- Orden: continuidad de la autorización vigente; sin ID de orden comunicado. Se mantiene el checkpoint existente.
- Actuación: revisión estática del flujo real `readPdf → coldLoad → parseDocumentPages → IndexedDB` y reconstrucción local independiente de filas/columnas del PDF aportado, sin transferir el original a servicios externos.
- Resultado de conciliación: 85 códigos de producto y 251 unidades; coincide con los valores declarados en la hoja. Las tres celdas de cantidad vacías se mantienen como cero conforme a la lógica existente; no se toma el campo de devoluciones previstas como cantidad de mercancía.
- Ubicaciones: `K079` y `RET-10` no encajan en el patrón de ubicación actual. Se conservan como no ubicadas; no se les asigna pasillo. El resto de ubicaciones normalizadas se reconocen en la reconstrucción local.
- Código revisado: el importador exige almacén `COR_01_COR`, valida recuento y suma, y solo después persiste el PDF original como ArrayBuffer en IndexedDB bajo la clave de carga y su hash. La lectura mantiene compatibilidad con registros File/Blob anteriores.
- Estado: PASS de conciliación local y revisión estática del flujo. IMPORTACIÓN REAL EN UI / PDF.js, confirmación de persistencia y relectura IndexedDB, y vista/impresión del original: PENDIENTES. No se simula ni se certifica una ejecución de navegador que no se ha realizado.
- Privacidad: PDF operativo permanece en el adjunto de la conversación; no se incorpora al repositorio, artefactos CI, Drive, Supabase ni BC. No se registran conductor, matrícula ni otros datos identificativos.
- Publicación: NO GO. Sin cambios en main, sin despliegue y sin cambios en PREPARA TANQUES.
- Drive: NO SINCRONIZADO; conector Google Drive deshabilitado por administrador.
- Siguiente paso: disponer de un entorno de navegador que cargue exactamente el HTML y los recursos vendor de la rama LAB para ejecutar el documento desde la UI; verificar el objeto IndexedDB recuperado byte a byte y revisar las dos ubicaciones pendientes. Después, vista previa/impresión controlada.


## Resumen compacto de importación e incidencias · 2026-12-07 22:50 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN · Propuesta 2.
- Orden: autorización del usuario recibida el 07/12/2026; no se proporcionó ID de orden. Se conserva el checkpoint existente, sin crear un identificador nuevo.
- Actuación: en la rama LAB se añadió el KPI «Importadas sin incidencias», se convirtió «Incidencias» en acceso al detalle y se compactó el aviso de importación para mostrar un resumen. El detalle conserva los PDF no importados, incidencias de cargas y avisos de descartes. Duplicadas omitidas y canceladas no se contabilizan como importadas.
- Código: `control-cargas-prueba3.html`, commit `d024eb72da02ffccf3c974e5fa239200d543f642`.
- Pruebas: ampliación `tests/visura15-propuesta2.spec.mjs`, commit `73d3859537db33a0c8454f6740219e041666d338`. Workflow dedicado run `47927591728`: job regression SUCCESS; job browser IN_PROGRESS al registrar este checkpoint. CI general run `47927591336` también en curso.
- Estado: LAB implementado; homologación de navegador pendiente. No se ha modificado main ni publicado.
- Datos: solo fixtures sintéticos; no se modifican claves localStorage, IndexedDB, PDFs originales ni datos reales.
- Drive: NO SINCRONIZADO (sin acceso confirmado).
- Siguiente paso: esperar resultado de Chromium/WebKit, corregir fallos si aparecen y entregar evidencia. La publicación requerirá autorización independiente.


## Homologación de mejoras de importación, destino y observaciones · 2026-12-07 23:44 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN · Propuesta 2 LAB.
- Orden: continuidad de la autorización vigente para las tres mejoras; no consta ID explícito de orden. Se conserva este checkpoint y no se crea un identificador nuevo.
- Actuación: cierre de la corrección del selector de destino individual y verificación de los workflows CI asociados al commit LAB `ada1767b9b27fecc1023b5156ac22c4165de1fda`.
- Estado: PASS automatizado. Workflow dedicado #47929387746: jobs `visura15-browser` y `test` SUCCESS. Workflow general #47929387743: jobs `browser` y `regression` SUCCESS.
- Evidencia Playwright: 8/8 PASS en Chromium y WebKit. En ambos motores pasó «destino individual: edición, contadores y persistencia»; también pasó «PDF real: importación, original íntegro en IndexedDB y preparación para imprimir». El run de navegador subió el artefacto `visura15-propuesta2-evidencias`, ID `16108732683`, 431.394 bytes.
- Evidencia de código: `operatingP3Route(row)` prioriza `destination/destino` explícito CORUÑA/FERROL y, si no existe, conserva la clasificación por prefijo de camión CR/FR; no infiere desde el texto libre de ruta. El cambio individual persiste en el objeto de carga y, si falla `persist()`, revierte el valor. El panel de incidencias solo muestra el enlace cuando hay cargas no verificadas o errores de importación; los avisos informativos aislados no lo activan.
- Observaciones: el importador extrae `observations` mediante `leerObservacionesCabecera(pages)`; la carga y el listado generado muestran ese contenido. Se reutiliza la acción existente «Generar listado». No se ha añadido un editor independiente ni un nuevo generador de documentos porque no se ha identificado otro mecanismo existente en este módulo.
- Pruebas y límites: el PDF procesado por el test de CI es un fixture sintético, no el PDF operativo del usuario. IndexedDB se verifica byte a byte con el original sintético; la preparación de impresión comprueba la llamada a `window.print()` mediante stub, no impresión física. El PDF operativo aportado anteriormente no se ha subido a CI ni a servicios externos; su importación desde la UI y la impresión en el iPhone/dispositivo objetivo siguen pendientes de comprobación manual.
- Seguridad: los cambios permanecen en la rama LAB `lab/visura15-redisenio-propuesta2-20261207`. No se ha creado PR, no se ha fusionado el rediseño en `main`, no se ha desplegado ni publicado. No se ha tocado PREPARA TANQUES, Supabase, BC ni datos productivos.
- Evidencias: workflow dedicado https://github.com/josegude-ux/KONTROLA/actions/runs/47929387746 ; workflow general https://github.com/josegude-ux/KONTROLA/actions/runs/47929387743 ; artefacto https://github.com/josegude-ux/KONTROLA/actions/runs/47929387746/artifacts/16108732683 ; commit LAB https://github.com/josegude-ux/KONTROLA/commit/ada1767b9b27fecc1023b5156ac22c4165de1fda.
- Drive: NO SINCRONIZADO; conector Google Drive deshabilitado por administrador. No se afirma publicación en la carpeta central.
- Siguiente paso: revisión manual en iPhone de importación del PDF operativo, edición individual de destino, recuentos y generación del listado; revisar vista previa e impresión en el dispositivo objetivo. Tras esa comprobación, emitir recomendación para solicitar autorización independiente de publicación.


## Publicación y fusión controlada · 2026-12-07 23:49:15 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN · Propuesta 2.
- Orden: autorización explícita del usuario «Publica y fusiona», recibida el 07/12/2026. No se comunicó ID de orden; se conserva el checkpoint existente.
- Control de duplicidades: la PR inicial #127 quedó cerrada sin merge al detectarse divergencia de main y solapamiento con la corrección de filtros ya publicada. Se preparó una rama limpia desde main vigente que conserva ese cambio. La PR efectiva es #128; no duplicar integración.
- Actuación: PR #128 fusionada mediante squash. Commit de main y merge: `3f0a7c9c531c991fdfd965a6d1177fc99f230b37`.
- Alcance integrado en main: resumen compacto de importación/incidencias; edición individual de destino CORUÑA/FERROL con persistencia, contadores y filtros; extracción/presentación de observaciones PDF en carga y listado; pruebas y este checkpoint. Se conserva el fix concurrente de filtros de Hoja de reparto y Matrículas por peso.
- CI PR: workflow general #47937853127 PASS (dependencias, sintaxis, regresión general, migraciones/RLS/concurrencia). Job Playwright de esta PR fue SKIPPED por la condición de rama; la matriz completa Chromium/WebKit 8/8 PASS está acreditada por el workflow dedicado #47929387746 sobre el código de aplicación equivalente en LAB, junto con #47929387743 general PASS.
- Publicación: GitHub Pages workflow #47937984376, build SUCCESS y deploy SUCCESS. GitHub reportó «Reported success» para el commit publicado. Artefacto Pages ID `16111669150`. URL de entorno confirmada por el workflow: https://josegude-ux.github.io/KONTROLA/.
- Estado: MERGED + PUBLISHED. Main HEAD verificado como `3f0a7c9c531c991fdfd965a6d1177fc99f230b37`.
- Límites: los PDFs de pruebas son sintéticos; no se ha hecho comprobación manual en iPhone ni impresión física. No se declara homologación física. No se modificaron PREPARA TANQUES, Supabase, Business Central ni datos operativos.
- Drive: NO SINCRONIZADO; conector Google Drive deshabilitado por administrador. El checkpoint está guardado en GitHub; no se afirma copia en Drive.
- Evidencias: PR fusionada https://github.com/josegude-ux/KONTROLA/pull/128 ; CI PR https://github.com/josegude-ux/KONTROLA/actions/runs/47937853127 ; CI Chromium/WebKit https://github.com/josegude-ux/KONTROLA/actions/runs/47929387746 ; Pages deploy https://github.com/josegude-ux/KONTROLA/actions/runs/47937984376 ; commit https://github.com/josegude-ux/KONTROLA/commit/3f0a7c9c531c991fdfd965a6d1177fc99f230b37.
- Siguiente paso: prueba de aceptación manual en iPhone con una hoja PDF operativa autorizada y verificación de vista previa/impresión; recoger incidencias sin alterar los datos operativos.


## Incidencias de generación conjunta y sincronización de preparación · 2026-12-08 07:35:24 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / KONTROLA.
- Orden: autorización del usuario para desarrollar en LAB la corrección del conjunto de listados y la sincronización entre Panel de cargas y Control de Cargas; no se facilitó ID de orden. Se conserva este checkpoint, sin crear un identificador nuevo.
- Rama LAB de trabajo: `lab/visura15-sincronizacion-listados-20261208`, creada desde `main`.
- Actuación PDF: se modifica en LAB el bucle de «Generar todos los listados» para aislar los errores por carga. Un PDF que falle ya no abortará silenciosamente el conjunto entero: el documento mostrará una incidencia identificada por LP y el resto continuará. El resumen informa cuántas cargas se generaron y cuáles fallaron. No se altera la importación, matrículas por peso ni hoja de reparto.
- Evidencia PDF: commit LAB `d79cff0681335cd696f8506939f943f794c68e45` en `control-cargas-prueba3.html`. La causa exacta de `Invalid PDF structure` aún no está identificada; falta ejecutar CI y probar con el conjunto real que falla. No se afirma que la incidencia esté resuelta.
- Hallazgo de sincronización: `src/app.mjs` inicia y finaliza tiempos con `kontrola_iniciar_preparacion` / `kontrola_finalizar_preparacion`, que escriben en `kontrola_preparaciones` y actualizan `kontrola_cargas.estado`. En cambio, `src/prueba3-tiempos.mjs` lee/escribe `visura_p3_cargas` y opera mediante `visura_p3_comando`; son circuitos y fuentes de estado distintos. Por eso el inicio del panel no se refleja en Control de Cargas.
- Restricción técnica/documental: la ficha de continuidad indica que PRUEBA_3 usa tablas propias y no debe modificar KONTROLA; el esquema F3A R3 aplicado en test también declara que no modifica tablas KONTROLA ni los registros `visura_p3`. La autorización actual habilita desarrollo LAB, pero no autoriza escrituras a Supabase productivo ni cambios de datos reales.
- Estado sincronización: diagnóstico confirmado; implementación de puente bidireccional pendiente de definir y probar sobre esquema aislado. No se realizará doble escritura en producción ni se mezclará el estado de dos fuentes sin contrato transaccional, correspondencia de operario y política de cierre/reasignación.
- Pruebas: no hay ejecución Actions asociada al commit PDF en este checkpoint; CI, Chromium/WebKit, Safari iPhone y reproducción del PDF conjunto real siguen pendientes. No se declara PASS.
- Evidencia adicional: revisión de `supabase/migrations/20261026_kontrola_operacion_integral.sql` y `docs/sql-aplicado/VISURA_F3A_R3_ESQUEMA_20261117.sql`; se confirma la separación de las tablas y RPC descrita.
- Drive: NO SINCRONIZADO; conector Google Drive deshabilitado por administrador. El checkpoint solo se actualiza en la rama GitHub LAB.
- Siguiente paso: homologar el manejo por carga del PDF en CI y, en paralelo, definir un contrato único de preparación (LP/almacén, operario, inicio/fin, idempotencia, cierre por cambio, concurrencia) con pruebas PostgreSQL temporales antes de proponer cualquier cambio de RPC o migración. No publicar ni desplegar.


## Continuación LAB · homologación de navegador y contrato de sincronización · 2026-12-08 08:17:05 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / KONTROLA. Orden: continuidad de la autorización recibida; ID específico no facilitado, no se genera uno nuevo.
- Rama: `lab/visura15-sincronizacion-listados-20261208`.
- PR #130: https://github.com/josegude-ux/KONTROLA/pull/130 (borrador, no fusionada).
- CI inicial PR #130, run #48003825731: job `test` SUCCESS; `visura15-browser` SKIPPED porque el workflow solo habilitaba ramas LAB antiguas.
- Corrección de CI en LAB: se añadió la rama actual a los triggers y condición del job Playwright. Commit de workflow: `641d743deb2ab6467cfe987fa35f33d03bedf486`.
- CI de homologación actualizado: run #48009273273, job `visura15-browser` IN_PROGRESS y job `test` IN_PROGRESS al registrar este checkpoint. No declarar PASS hasta completar ambos.
- Comparación con main: rama ahead 2 commits antes de la actualización del workflow; no se ha fusionado ni desplegado.
- Hallazgo arquitectura sincronización confirmado en código: `src/prueba3-tiempos.mjs` declara aislamiento expreso y escribe en `visura_p3_cargas` vía `visura_p3_comando`; Panel de cargas de KONTROLA usa `kontrola_iniciar_preparacion` / `kontrola_finalizar_preparacion`, con tablas `kontrola_preparaciones` y estado `kontrola_cargas`. Los operarios proceden de catálogos/identidades distintos. Un simple refresh o overlay visual no sincroniza la identidad ni el ciclo de vida y podría generar estados/tiempos contradictorios.
- Decisión de seguridad: no se introduce todavía puente RPC ni doble escritura. Antes se necesita contrato explícito de correspondencia LP + almacén + identidad del operario, autoridad del reloj, reasignación/cambio de carga, finalización/controlada, operaciones offline/cola y conciliación idempotente. Desarrollo limitado a LAB; sin escrituras a Supabase productivo ni cambios de datos reales.
- PDF: continúa aplicada la tolerancia por carga con identificación de LP fallida y continuidad del lote; falta un test Playwright específico de conjunto multi-PDF y reproducción con el conjunto real del usuario. La prueba PDF individual existente no cubre el error observado en lote.
- Producción: sin cambios. Drive: NO SINCRONIZADO (conector deshabilitado).
- Siguiente paso: esperar resultado de run #48009273273; añadir test de lote con PDF válido + PDF estructuralmente inválido + PDF válido, comprobando que se identifican fallos y que el lote no aborta. Después cerrar diseño de sincronización y tests de conciliación antes de programar cualquier puente.


## Continuación LAB · prueba de conjunto multi-PDF y CI · 2026-12-08 08:20:59 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / KONTROLA. Orden: continuidad de la autorización LAB ya registrada; no se facilitó ID de orden. Se conserva el checkpoint existente.
- Rama: `lab/visura15-sincronizacion-listados-20261208`. PR #130 sigue abierta, draft, sin merge.
- CI previo completado: run #48009273273, jobs `test` y `visura15-browser` SUCCESS. Homologación Chromium/WebKit del estado de la rama anterior a la nueva prueba.
- Prueba nueva: se añadió Playwright multi-PDF con tres cargas sintéticas y originales en IndexedDB: PDF válido, bytes PDF inválidos, PDF válido. Comprueba aviso con LP/error, continuidad de los otros dos documentos y resumen 2/3.
- Commit de prueba: `020eb712fed95dd82dd3af95e14f0eff2e2fe70b`. Corrección inmediata del fixture para almacenar los PDF válidos como ArrayBuffer, no como array serializado: `fc90e985dbd83849daf2e557f4b5831d6dc37f11`.
- CI de la nueva prueba: run #48009678119. Job `test` SUCCESS; `visura15-browser` seguía IN_PROGRESS al registrar este checkpoint. Esta ejecución se inició antes del commit de corrección del fixture; no atribuirle cobertura validada de `fc90e985`. Falta una ejecución Playwright sobre el HEAD corregido.
- Diagnóstico PDF: el flujo previo abortaba el conjunto completo si `prepararMercancia` rechazaba la lectura de un original. La contención por carga ya está en la app LAB. La prueba busca reproducirlo con bytes sintéticos; no es aún la reproducción del PDF real del usuario ni identifica la causa raíz del archivo original.
- Sincronización de tiempos: sigue sin puente implementado. Los circuitos y tablas de KONTROLA y PRUEBA_3 están separados y tienen catálogos de operarios distintos; no se crea doble escritura ni se alteran esquemas productivos. El siguiente trabajo es cerrar contrato de fuente de verdad, LP/almacén, identidad, reloj, reasignación/cierre, offline y conciliación idempotente antes de cualquier migración.
- Producción: sin cambios; no merge ni despliegue. Drive: NO SINCRONIZADO (conector deshabilitado).
- Siguiente paso: obtener resultado del run #48009678119; lanzar homologación sobre el HEAD `fc90e985` y corregir cualquier fallo del test. Después, reproducir con un PDF real anonimizado/autorizado y seguir con contrato de sincronización aislado.


## Continuación LAB · multi-PDF homologado y contrato de sincronización · 2026-12-08 10:21:00 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / KONTROLA. Orden matriz VISURA-15-AUDITORIA-RECUPERACION-001; distribución VISURA-00-DIST-F2-001. Continuidad de autorización LAB existente; no se genera nuevo ID de orden.
- Duplicidad: se continúa la rama y PR #130 existentes; no se abre PR ni rama paralela.
- Rama: lab/visura15-sincronizacion-listados-20261208. PR #130 draft, sin merge.
- Evidencia CI definitiva del test multi-PDF: run #48009895445. Jobs test y visura15-browser SUCCESS. Logs Playwright: 10 tests passed (10.1 s), Chromium y WebKit. Test nuevo “conjunto multi-PDF: una estructura inválida no aborta las cargas válidas”: Chromium PASS y WebKit PASS. Escenario: PDF válido + bytes PDF inválidos + PDF válido; se valida aviso LP/error, continuidad de los dos válidos y resumen 2/3.
- Evidencia: https://github.com/josegude-ux/KONTROLA/actions/runs/48009895445. Job browser ID 147284999234.
- Alcance: fixture sintético en IndexedDB; demuestra tolerancia a fallo individual y continuidad del lote en ambos motores. No reproduce todavía el PDF real que reportó el usuario ni identifica la causa raíz del archivo.
- Arquitectura de sincronización revisada:
  - PRUEBA_3 src/prueba3-tiempos.mjs: lee visura_p3_cargas y operarios de visura_p3_operarios, usa visura_p3_comando; conserva cola local IndexedDB con UUID por operación, reintentos y hora del servidor.
  - KONTROLA src/app.mjs: inicia/finaliza con kontrola_iniciar_preparacion / kontrola_finalizar_preparacion; estado persistido en kontrola_preparaciones y kontrola_cargas; inicio con p_request_id.
  - Clave de conciliación viable: almacén + LP + SHA-256 del PDF, siempre que ambos lados validen la misma revisión/hash. LP por sí solo no basta.
  - No hay identidad común acreditada entre visura_p3_operarios y usuarios/operarios de KONTROLA. No mapear por nombre libre; se necesita correspondencia explícita, autorizada y única.
  - Reloj autoritativo: PostgreSQL/server timestamp, con comando transaccional idempotente. El cliente conserva UUID en cola y nunca declara inicio/cierre confirmado por optimismo.
  - Reasignación/cambio de carga: transiciones atómicas; cerrar anterior e iniciar nueva solo tras autorización/confirmación; conflictos resueltos con bloqueo servidor.
  - Offline: cola persistida con UUID y hash; no mostrar sincronizado hasta recibo del servidor; resolver conflictos de versión/hash sin sobrescribir historial.
- Restricción documental preexistente: contrato PRUEBA_3 prohíbe modificar kontrola_*; KONTROLA no debe recibir doble escritura directa desde ambos clientes. El esquema F3A R3 aplicado en test también declara no modificar kontrola_* ni visura_p3_*. La integración no puede ser un RPC cliente ni doble escritura. Requiere contrato coordinador nuevo, autorizado y probado en PostgreSQL aislado, sin violar límites de ambas aplicaciones.
- Decisión: no implementar escrituras cruzadas ni migración sobre Supabase real. La siguiente etapa LAB será especificación de transición compartida y pruebas contractuales aisladas con dos fuentes simuladas: hash/revisión, identidad, idempotencia, reasignación, cierre, offline y carreras. Después se evaluará un adaptador de lectura común.
- Producción: sin cambios; no merge ni deploy. Drive: NO SINCRONIZADO (conector deshabilitado).
- Siguiente paso: añadir especificación y tests contractuales aislados a PR #130; continuar diagnóstico del PDF con datos reales anonimizados solo si se facilitan. No tocar “Matrículas por peso” ni “Hoja de reparto”.


## Continuación LAB · contrato coordinador y homologación · 2026-12-08 12:19:10 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / KONTROLA. Se conserva la orden y checkpoint existentes; no se genera ID nuevo. Distribución: VISURA-00-DIST-F2-001.
- Rama: `lab/visura15-sincronizacion-listados-20261208`. PR #130 sigue abierta, draft y sin merge: https://github.com/josegude-ux/KONTROLA/pull/130.
- Contrato LAB añadido: `docs/contracts/VISURA-15-CONTRATO-COORDINACION-PREPARACION-LAB-001.md`, commit `33888d88eeea3e4ce32af3338a4d16ec85615787`. Define clave almacén+LP+SHA-256+revisión, correspondencia explícita biyectiva de operarios, UUID idempotente, reloj servidor, transiciones, reasignación atómica, cola offline, conflictos y decisiones aún abiertas. No selecciona fuente de verdad.
- Pruebas aisladas añadidas: `tests/visura15-coordinacion-contrato.test.mjs`, commit `8786369bc500de7c314f6400c83bf778c8a6830e`. Simulador puro, sin Supabase ni escrituras a tablas.
- CI PR #130 sobre HEAD `8786369b`: run #48047496193, ambos jobs SUCCESS. Job `test`: 669/669 PASS, incluye 10 pruebas del contrato (subtests 594–603). Job `visura15-browser`: SUCCESS; 10/10 Playwright Chromium/WebKit, incluido conjunto multi-PDF con PDF válido + bytes inválidos + PDF válido. Artefacto de evidencias ID 16161099459: https://github.com/josegude-ux/KONTROLA/actions/runs/48047496193/artifacts/16161099459.
- Evidencia CI: https://github.com/josegude-ux/KONTROLA/actions/runs/48047496193.
- Límites: los tests contractuales son simulación de lógica de negocio, no prueban todavía RPC/transacciones reales PostgreSQL del coordinador ni deciden la fuente maestra. El Playwright multi-PDF es sintético; no identifica la causa raíz del PDF real del usuario.
- Producción: sin cambios; PR sin merge ni deploy. Supabase productivo no tocado. No se han alterado contratos/tablas `visura_p3_*` ni `kontrola_*`.
- Drive: NO SINCRONIZADO; conector Google Drive deshabilitado por administrador. El checkpoint queda actualizado solo en GitHub LAB.
- Siguiente paso: ampliar el simulador para cubrir cambio de hash/revisión, destino ya activo, evento de cierre concurrente y rollback de reasignación; después diseñar prueba PostgreSQL aislada del coordinador sin aplicar migraciones reales. La elección de autoridad/fuente maestra sigue pendiente de decisión aprobada.


## Continuación LAB · ampliación de invariantes y prueba PostgreSQL temporal · 2026-12-08 19:48:27 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / KONTROLA. Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Continuidad de la autorización LAB ya registrada; no se crea ID de orden ni checkpoint nuevo.
- Duplicidad: continuados la rama y PR #130 existentes; sin rama/PR paralelas.
- Rama: `lab/visura15-sincronizacion-listados-20261208`. PR #130 abierta, draft, sin merge.
- Ampliación del simulador contractual: cuatro casos añadidos: hash/revisión diferentes con misma LP, destino ya activo, fallo al abrir destino (rollback sin alterar origen/historial) y cierre concurrente con versión obsoleta. La reasignación valida antes de confirmar escrituras mediante staging.
- Prueba PostgreSQL temporal añadida: `tests/integration/visura15-coordinator-contract.sql`; usa tablas TEMP, transacción y rollback, sin migraciones ni conexiones Supabase. Comprueba identidad documental, destino ocupado, rollback de apertura y rechazo de versión obsoleta.
- CI actualizado para ejecutar el SQL en el servicio PostgreSQL 16 desechable ya configurado en Actions, antes de las pruebas de integración existentes. Cambios en commits: tests `f78433271a97897632c7f85069dd73c9ee7c93d2`, SQL `5f48ed163da2b20584ef797616563ac0a0dda9e6`, corrección de aserción `195b631efc72eb1c7cc1ab7c74ae9c1708213f41`, workflow `39be478a21c94927556df3f3129e0f4ac53a4405`.
- Estado de verificación al registrar: commits confirmados en rama y PR; aún no se ha recibido ejecución Actions asociada al HEAD final `39be478a21c94927556df3f3129e0f4ac53a4405`. Por tanto, los nuevos tests están PENDIENTES DE CI; no declarar PASS.
- Alcance/limitaciones: PostgreSQL temporal prueba invariantes básicas y rollback en una única sesión; no acredita todavía concurrencia real entre sesiones, RLS, RPC de producción ni interoperabilidad de los dos clientes. No se han aplicado migraciones ni ejecutado escrituras en Supabase productivo.
- Decisión pendiente: fuente única de verdad y autoridad de asignación de operario siguen sin elegir. No se implementa puente ni doble escritura.
- Producción: sin cambios; no merge ni deploy. Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: obtener CI del HEAD final; corregir cualquier fallo y ampliar concurrencia PostgreSQL con dos sesiones si el runner/infraestructura lo permite. Después revisar el contrato con responsables de ambos módulos antes de definir RPC/adaptador. No tocar «Matrículas por peso» ni «Hoja de reparto».


## Resultado de homologación · CI coordinador VISURA 15 · 2026-12-08 19:50:35 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / KONTROLA. Orden matriz VISURA-15-AUDITORIA-RECUPERACION-001; distribución VISURA-00-DIST-F2-001. Continuidad del mismo checkpoint; sin nuevo ID.
- CI PR #130: run #48134761768, sobre commit de código/workflow `39be478a21c94927556df3f3129e0f4ac53a4405`. Ambos jobs SUCCESS:
  - `test`: SUCCESS; regresión Node, prueba PostgreSQL temporal VISURA 15 SUCCESS y suite de integración existente `KONTROLA_DATABASE_OK migrations=6 workflow=passed revisions=passed stats=passed concurrency=passed archive=passed`.
  - `visura15-browser`: SUCCESS; Playwright Chromium/WebKit, 10/10 tests PASS. El test de conjunto multi-PDF permanece PASS en ambos motores.
- Prueba PostgreSQL: paso `Contrato coordinador VISURA 15 en PostgreSQL temporal` SUCCESS. La base PostgreSQL 16 del servicio CI se usa como entorno desechable; el script crea tablas TEMP y termina con ROLLBACK. No hay migraciones ni escrituras Supabase.
- Artefacto: ID `16201147274`, evidencias Playwright: https://github.com/josegude-ux/KONTROLA/actions/runs/48134761768/artifacts/16201147274.
- Ejecución: https://github.com/josegude-ux/KONTROLA/actions/runs/48134761768.
- Nota de trazabilidad: el run valida el código, pruebas y workflow del commit `39be478a`; el checkpoint documental se actualizó después en commit `bf582e92875a80bbdc58a2be08c653f7b0678b25` y no altera código ni workflow.
- Límites: la prueba PostgreSQL cubre invariantes y rollback en una sesión; no demuestra carreras reales multi-sesión ni RLS/RPC del coordinador productivo. El PDF sigue validado con fixtures sintéticos, no con el archivo real del usuario. La fuente maestra continúa sin decisión.
- Estado: CI PASS para el alcance LAB añadido. PR #130 permanece draft y sin merge. Producción y Supabase productivo intactos. Drive: NO SINCRONIZADO (conector deshabilitado).
- Siguiente paso: añadir prueba PostgreSQL concurrente de dos sesiones si la infraestructura de integración existente permite coordinar conexiones, y revisar la definición funcional de autoridad/fuente única con ambos módulos. No implementar puente ni publicar hasta decisión/orden específica.


## Continuación · concurrencia PostgreSQL real entre dos sesiones · 2026-12-08 19:53:23 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / KONTROLA. Orden matriz VISURA-15-AUDITORIA-RECUPERACION-001; distribución VISURA-00-DIST-F2-001. Continuación del mismo checkpoint e instrucción; no se crea ID nuevo.
- Infraestructura revisada: workflow CI usa servicio PostgreSQL 16 desechable y el runner tests/integration/run.sh restringe las pruebas a PostgreSQL local/CI, no remoto.
- Se añade tests/integration/visura15-coordinator-concurrency.sh: crea esquema aislado temporal, inicia dos conexiones psql independientes que compiten por cerrar la misma preparación con la misma versión, comprueba una sola transición/evento y versión final 2, y elimina el esquema mediante trap.
- Workflow actualizado para ejecutar la prueba concurrente después del contrato PostgreSQL y sobre la base efímera kontrola_test.
- Commits: script 3310314438426875d31b9e39f555f43f3bdd24be; workflow f0c197cc7130d66ca7a3cf963186c2ae01d0352b.
- Verificación de rama/PR: PR #130 sigue abierta y draft, HEAD f0c197cc7130d66ca7a3cf963186c2ae01d0352b; aún no aparece ejecución Actions asociada al HEAD al momento de este registro. Prueba de dos sesiones: PENDIENTE DE CI; no declarar PASS.
- Seguridad: solo schema temporal dentro de DB de CI desechable; no migraciones, no RPC, no escritura Supabase productivo. No cambia la decisión pendiente de fuente maestra.
- Producción: sin merge ni deploy. Drive: NO SINCRONIZADO (conector deshabilitado).
- Siguiente paso: verificar CI del HEAD; si falla, corregir y reprobar. Si pasa, documentar el alcance exacto; luego preparar decisión funcional de fuente de verdad/identidad entre Panel de Cargas y KONTROLA, sin implementar integración hasta aprobación.


## Corrección de orden CI · prueba de concurrencia · 2026-12-08 19:54:18 Europe/Madrid

- Módulo 15; misma orden matriz VISURA-15-AUDITORIA-RECUPERACION-001, distribución VISURA-00-DIST-F2-001; continuidad del checkpoint, sin nuevo ID.
- Primer CI de concurrencia (#48135517421) detectó fallo de configuración, no de lógica concurrente: el paso se ejecutaba antes de npm run test:db y, por tanto, antes de crear la base kontrola_test (FATAL: database does not exist).
- Corrección: mover la prueba de dos sesiones después del paso Migraciones, RLS y concurrencia, que crea la base aislada. Commit workflow: a59a184462a2db37a71670906353f408756aaf46.
- CI correctivo PR #130 run #48135713892: QUEUED al registrar. No declarar prueba concurrente aprobada todavía.
- Evidencia del fallo inicial: job test, paso “Carrera concurrente del coordinador VISURA 15 (dos sesiones)”; causa comprobada en logs: base no creada aún. El test unitario PostgreSQL anterior y suites ya aprobadas no se invalidan por este error de orden.
- Sin cambios en producción, Supabase productivo ni main. PR #130 continúa draft/no merge. Drive: NO SINCRONIZADO.
- Siguiente paso: inspeccionar el nuevo run; confirmar que test:db crea kontrola_test y que la carrera de dos sesiones devuelve VISURA15_COORDINATOR_CONCURRENCY_OK. Corregir/reprobar si aparece otro fallo.


## Homologación final · carrera concurrente dos sesiones · 2026-12-08 19:55:22 Europe/Madrid

- Módulo 15 · PREPARA ALMACÉN / KONTROLA. Orden matriz VISURA-15-AUDITORIA-RECUPERACION-001; distribución VISURA-00-DIST-F2-001. Mismo checkpoint e instrucción; sin ID nuevo.
- CI correctivo PR #130 run #48135713892: AMBOS JOBS SUCCESS.
  - test: SUCCESS. La prueba de contrato PostgreSQL y la carrera concurrente de dos sesiones pasan; suite de migraciones/RLS/concurrencia existente también finaliza correctamente.
  - visura15-browser: SUCCESS; Playwright 10/10 PASS.
- Carrera concurrente: dos conexiones psql separadas intentaron cerrar la misma preparación con estado EN_CURSO y versión 1. Resultado verificado: una sola transición/evento, estado FINALIZADA y versión 2. Es una prueba de control optimista en PostgreSQL CI; no es una RPC productiva ni una prueba del coordinador real integrado con ambos módulos.
- Evidencia: run https://github.com/josegude-ux/KONTROLA/actions/runs/48135713892 ; artefacto Playwright ID 16199544568: https://github.com/josegude-ux/KONTROLA/actions/runs/48135713892/artifacts/16199544568.
- Causa del primer fallo y corrección: la carrera se ejecutaba antes de crear kontrola_test; se reordenó después de npm run test:db. La ejecución corregida completa pasa.
- Estado: LAB con pruebas añadidas PASS; PR #130 permanece draft/no merge. Producción, main y Supabase productivo intactos.
- Límites abiertos: prueba concurrente genérica del contrato, todavía no adaptada a un esquema coordinador definitivo; autoridad/fuente maestra entre Panel de Cargas y KONTROLA pendiente; no se ha probado con PDF real del usuario. No tocar funcionalidades individuales que ya funcionan.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: preparar matriz de decisión para fuente única de verdad y contrato de eventos/identidades entre Panel de Cargas y KONTROLA, dejando explícitas alternativas, efectos sobre ALMACÉN/TANQUES y riesgos. Someter la decisión funcional a responsables antes de cualquier puente, RPC, migración o publicación.


## Documento de decisión funcional · autoridad y sincronización · 2026-12-08 19:55:59 Europe/Madrid

- Se añade docs/architecture/VISURA-15-MATRIZ-DECISION-AUTORIDAD-SINCRONIZACION-001.md, commit d35cde69d40cc11383231104b011205fc38a9147.
- Compara cuatro alternativas sin seleccionar ninguna: Panel de Cargas maestro, KONTROLA maestro, coordinador dedicado o mantener aislamiento. Define reglas comunes, ocho decisiones funcionales pendientes y criterios de aceptación.
- Recomendación técnica no vinculante: no integrar hasta resolver autoridad; después, un único escritor transaccional y proyecciones de lectura, evitando doble escritura.
- Alcance explícito: ALMACÉN y TANQUES siguen separados; no se aprueba RPC, adaptador, migración, sincronización ni publicación.
- Checkpoint anterior y nueva matriz en la misma rama/PR #130. Producción y Supabase productivo intactos. Drive: NO SINCRONIZADO.
- Siguiente paso: revisión de responsables de ambos módulos y resolución expresa de D1–D8. Hasta entonces, solo documentación y pruebas aisladas.


## Homologación PostgreSQL ampliada · idempotencia y auditoría append-only · 2026-12-08 20:06:57 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / KONTROLA.
- Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Continuidad del mismo checkpoint; sin generar ID nuevo.
- Actuación: ampliar `tests/integration/visura15-coordinator-contract.sql` con pruebas PostgreSQL reales en tablas temporales para UUID idempotente, rechazo de UUID duplicado, payload conflictivo, unicidad de evento y protección append-only de auditoría.
- Corrección de implementación: delimitadores dollar-quoted PostgreSQL ajustados y verificados antes de CI.
- Commits LAB: `664db3d486268b854944e4b24f0a0bbc2ed18f82` (ampliación inicial), `65cdb5220bea86670e35736b6296ae131c709b0a` (corrección de delimitadores), `2de2a2dbcd6ea0ceabbf174583861196fdf55b45` (delimitadores finales verificados).
- CI: run #48137974700, SUCCESS. Job `test`: regresión, contrato PostgreSQL ampliado, migraciones/RLS/concurrencia y carrera real de dos sesiones, todos completados con éxito. Job `visura15-browser`: 10/10 PASS en Chromium y WebKit, incluyendo escritorio/móvil, PDF/IndexedDB e importación multi-PDF con fixture estructuralmente inválido.
- Artefacto: `visura15-propuesta2-evidencias`, ID `16202257972`, 431.394 bytes; caduca 2027-03-08. Evidencia: https://github.com/josegude-ux/KONTROLA/actions/runs/48137974700/artifacts/16202257972.
- Ejecución: https://github.com/josegude-ux/KONTROLA/actions/runs/48137974700. Commit verificado: https://github.com/josegude-ux/KONTROLA/commit/2de2a2dbcd6ea0ceabbf174583861196fdf55b45.
- Alcance: pruebas sobre PostgreSQL 16 desechable y fixtures sintéticos. No demuestra integración real con PRUEBA_3 ni KONTROLA productivo. No se usaron datos reales ni credenciales productivas.
- Estado: CI COMPLETO — PASS. PR #130 sigue OPEN / DRAFT; sin merge ni publicación. `main`, producción y Supabase productivo sin cambios. ALMACÉN y TANQUES siguen separados.
- Bloqueos: autoridad funcional D1–D8 pendiente; reproducción de `Invalid PDF structure` con el conjunto real del usuario pendiente. La prueba multi-PDF sintética acredita aislamiento del fallo, no identifica la causa del PDF operativo.
- Drive: NO SINCRONIZADO. Google Drive aparece instalado pero deshabilitado por administrador; no se ha intentado eludir la restricción.
- Siguiente paso: mantener integración bloqueada hasta resolución D1–D8; cuando se disponga del conjunto PDF operativo autorizado, reproducirlo en LAB sin datos productivos y aislar la causa. Después ampliar pruebas de aceptación de ambos clientes y dos identidades.


## Decisión funcional D1 · selección de circuito y finalización diferenciada · 2026-12-08 20:16:33 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Continuidad del mismo checkpoint; sin generar ID nuevo.
- Actuación: registrar la decisión funcional expresada por el responsable y actualizar la matriz docs/architecture/VISURA-15-MATRIZ-DECISION-AUTORIDAD-SINCRONIZACION-001.md.
- Decisión: todas las cargas entran por Panel de Cargas. El Panel inicia el control y elige el circuito. Las cargas que no se revisen pueden cerrarse directamente desde el Panel como FINALIZADA_SIN_REVISION; las derivadas a Control de Cargas se revisan allí y, al completar la verificación, se cierran como FINALIZADA_VERIFICADA. Ambos resultados deben quedar diferenciados en el histórico común, con trazabilidad del circuito seguido.
- Autoridad: no se declara un maestro técnico global. El Panel es propietario de la selección de ruta y del cierre directo; Control de Cargas es propietario de las transiciones de revisión y del cierre verificado. El contrato deberá impedir doble escritura de una misma transición y reflejar únicamente resultados confirmados.
- D1: ruta funcional aceptada. D2 parcialmente resuelta: el inicio nace en Panel, pero quedan pendientes la pantalla exacta de asignación del operario y el inicio del reloj. D3 parcialmente resuelta: quedan pendientes reasignación, abandono, reapertura y motivos. D4–D8 permanecen pendientes.
- Estado: DOCUMENTACIÓN LAB ACTUALIZADA; sin cambios de aplicación, SQL, RPC, migraciones, datos ni Supabase productivo. No se ejecutan nuevas suites por tratarse de una actualización documental; CI de la rama se comprobará por el commit resultante.
- Evidencia: matriz actualizada en la rama lab/visura15-sincronizacion-listados-20261208; checkpoint existente ampliado, sin crear otro identificador.
- Bloqueos: contrato técnico de eventos/estados y D2–D8; no iniciar integración ni doble escritura. PR #130 sigue en borrador, sin merge ni publicación.
- Drive: NO SINCRONIZADO; conector Google Drive deshabilitado por administrador.
- Siguiente paso: verificar el commit documental y CI; después abordar D2–D8 una por una sin inferir reglas operativas.

## Alineación documental de D1 y PR · 2026-12-08 20:17:11 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Continuidad del mismo checkpoint; sin ID nuevo.
- Actuación: corregir la sección de hechos y la recomendación de la matriz para reflejar que D1 resuelve la ruta funcional, pero no selecciona un maestro técnico global. Actualizar la descripción de PR #130 para reflejar los dos estados finales y la autoridad separada por transición.
- Evidencia: commit de matriz inicial D1 `26135580ef6c2d38f8c4d1a642087189b5d74d14`; commit de checkpoint D1 `9a554cfceed296d3708a764596584cb71568a948`; corrección de matriz `d56ef9963b06c1f25c30dcbb8fff448cd3a0abee`. PR #130: https://github.com/josegude-ux/KONTROLA/pull/130.
- Estado: documentación actualizada en LAB; PR #130 sigue OPEN / DRAFT, `merged=false`; base `main` SHA `fb8ed1231e02f9b594a27c9e29a958782349b4c6` sin cambios. No se modificó código de aplicación, SQL, RPC, migraciones, datos ni Supabase productivo.
- Pruebas: no se repiten suites por cambios exclusivamente documentales. No aparece ejecución Actions asociada al commit documental consultado; esto no altera el PASS previamente acreditado para el commit de código `2de2a2dbcd6ea0ceabbf174583861196fdf55b45`.
- Bloqueos: D2–D3 resueltos funcionalmente; D4–D8 pendientes. Falta contrato técnico por transición, mapeo de operarios, política offline, visibilidad y auditoría. El PDF operativo real para reproducir `Invalid PDF structure` sigue pendiente.
- Drive: NO SINCRONIZADO; conector Google Drive deshabilitado por administrador.
- Siguiente paso: resolver D2–D8 de forma incremental y aprobar el contrato técnico antes de implementar adaptadores, RPC, migraciones o sincronización.

## Estado documental final D1–D8 · 2026-12-08 20:17:23 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN. Orden matriz VISURA-15-AUDITORIA-RECUPERACION-001; distribución VISURA-00-DIST-F2-001. Mismo checkpoint, sin nuevo ID.
- Actuación: alinear la cabecera de estado de la matriz con las decisiones registradas y verificar continuidad documental.
- Evidencia: commit de matriz con estado D1 aceptada, D2–D3 parciales y D4–D8 pendientes: `66921587276ca9dc0e0747093a0e071f0aaf585a`. Checkpoint actualizado en la misma rama.
- Estado: D1 funcional documentada; no existe elección de maestro técnico global. D2–D3 parciales; D4–D8 pendientes. PR #130 sigue OPEN / DRAFT; sin merge ni publicación. `main` y Supabase productivo intactos.
- Pruebas: no repetidas; los cambios son exclusivamente documentales. CI PASS previamente acreditado para el código en `2de2a2dbcd6ea0ceabbf174583861196fdf55b45`; no atribuir ese PASS a los commits documentales posteriores.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: abordar D2–D8 en el orden funcional, sin desarrollar integración hasta aprobar el contrato técnico.

## Decisión funcional D2 · asignación del operario desde Panel · 2026-12-08 (hora no verificada)

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Continuidad del checkpoint existente; no se genera ID nuevo.
- Actuación: registrar la opción A seleccionada por el responsable para D2 y actualizar la matriz de decisiones.
- Decisión: el Panel de Cargas asigna al operario antes de derivar la carga. Control de Cargas recibe la carga con el operario ya asignado; no debe realizar una segunda asignación independiente al recibirla.
- Pendiente dentro de D2: definir el evento exacto de inicio del reloj (al asignar/derivar desde Panel o al aceptar/iniciar la revisión en Control de Cargas). La opción A no resuelve por sí sola ese detalle.
- Estado: D2 RESUELTA EN ASIGNACIÓN; INICIO DEL RELOJ PENDIENTE. Sin cambios en aplicación, SQL, RPC, migraciones, datos ni Supabase productivo. Sin nuevas suites porque el cambio es documental.
- Evidencia: matriz actualizada en rama lab/visura15-sincronizacion-listados-20261208. La hora exacta de registro no se ha podido verificar en esta actuación y queda expresamente indicada como no verificada.
- Bloqueos: D3–D8 y evento de inicio del reloj; contrato técnico pendiente. PR #130 sigue en borrador, sin merge ni publicación. Drive: NO SINCRONIZADO.
- Siguiente paso: resolver el momento de inicio del reloj y continuar con D3, sin implementar integración hasta aprobar el contrato técnico.

## Verificación de consistencia documental D2 · 2026-12-08 (hora no verificada)

- Módulo: 15 · PREPARA ALMACÉN. Orden matriz VISURA-15-AUDITORIA-RECUPERACION-001; distribución VISURA-00-DIST-F2-001. Se conserva este checkpoint, sin nuevo ID.
- Actuación: alinear cabecera y resumen de la matriz tras registrar D2; actualizar el alcance de PR #130.
- Evidencia: commit de matriz actualizado `248ceac6e47235df6eb3cc06c1852af7da85cf81`; PR #130 actualizada: https://github.com/josegude-ux/KONTROLA/pull/130.
- Estado verificado: PR #130 OPEN / DRAFT, `merged=false`; HEAD `248ceac6e47235df6eb3cc06c1852af7da85cf81`; base `main` `fb8ed1231e02f9b594a27c9e29a958782349b4c6`. No se modifica main ni producción.
- Decisiones: D1 y D2 funcionalmente aceptadas; D2 incluye asignación previa en Panel, con inicio exacto del reloj aún pendiente. D3 parcial; D4–D8 pendientes.
- Pruebas: no repetidas; cambios documentales. No atribuir PASS de código anterior a estos commits.
- Hora: no verificada mediante fuente horaria en esta actuación; no se inventa.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: precisar inicio del reloj y resolver D3–D8 antes de diseñar o implementar sincronización.

## Decisión funcional D2 · inicio del reloj en Panel · 2026-12-08 22:28 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Continuidad del checkpoint existente; no se genera ID nuevo.
- Actuación: registrar la respuesta A del responsable para el evento de inicio del reloj y alinear la matriz de decisiones.
- Decisión D2 completa: el Panel asigna al operario antes de derivar la carga; Control de Cargas la recibe con esa asignación ya establecida. El reloj comienza cuando el Panel asigna al operario y envía la carga a Control de Cargas. La recepción o apertura posterior en Control no reinicia ni desplaza el inicio.
- Estado: D2 RESUELTA FUNCIONALMENTE (asignación e inicio del reloj). D1 y D2 funcionalmente aceptadas; D3 parcial; D4–D8 pendientes. Sin cambios en aplicación, SQL, RPC, migraciones, datos ni Supabase productivo. Sin nuevas suites: actualización exclusivamente documental.
- Evidencia: matriz actualizada en `docs/architecture/VISURA-15-MATRIZ-DECISION-AUTORIDAD-SINCRONIZACION-001.md`; rama `lab/visura15-sincronizacion-listados-20261208`. Hora de registro: 22:28 Europe/Madrid, verificada.
- Bloqueos: contrato técnico por transición y decisiones D3–D8. PR #130 sigue OPEN / DRAFT, sin merge ni publicación. `main` y producción intactos.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: abordar D3 (reasignación, abandono, reapertura y motivos obligatorios), sin implementar integración hasta aprobar el contrato técnico.


## Decisión funcional D3 · no existe reasignación · 2026-12-08 22:31:29 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Continuidad del checkpoint existente; no se genera ID nuevo.
- Actuación: registrar la aclaración expresa del responsable: «Las cargas no se reasignan».
- Decisión: la asignación realizada por el Panel antes de derivar la carga permanece durante todo el circuito. Control de Cargas recibe la carga con ese operario; no hay cambio de operario, reasignación ni reinicio de tramo por ese motivo.
- D3: reasignación descartada/no aplicable. Siguen pendientes únicamente reglas de abandono, reapertura y motivos obligatorios; no se infieren.
- Estado: DOCUMENTACIÓN LAB ACTUALIZADA. Sin cambios de aplicación, SQL, RPC, migraciones, datos ni Supabase productivo. No se repiten suites por cambio exclusivamente documental.
- Evidencia: matriz actualizada en `docs/architecture/VISURA-15-MATRIZ-DECISION-AUTORIDAD-SINCRONIZACION-001.md`, rama `lab/visura15-sincronizacion-listados-20261208`. Hora de registro: 22:31:29 Europe/Madrid, verificada.
- PR #130: OPEN / DRAFT; sin merge ni publicación. Main y producción intactos.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Checkpoint: se actualiza el existente; no se crea un identificador nuevo.
- Siguiente paso: precisar abandono, reapertura y motivos obligatorios de D3; después continuar D4–D8. Mantener bloqueada cualquier integración hasta aprobar el contrato técnico.


## Decisión funcional D3 · abandono y cierre · 2026-12-08 22:32:51 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Continuidad del checkpoint existente; sin nuevo ID.
- Actuación: registrar la respuesta expresa del responsable: una carga que no pueda completarse debe quedar abandonada y cerrada.
- Decisión: para una carga derivada a Control de Cargas que no pueda completarse, registrar el estado `ABANDONADA` y cerrar la carga; no dejarla abierta como pendiente. La asignación original del Panel permanece; no hay reasignación.
- D3: no reasignación y abandono con cierre definidos funcionalmente. Siguen pendientes reapertura y motivos obligatorios de abandono/cierre; no se presuponen.
- Estado: DOCUMENTACIÓN LAB ACTUALIZADA. Sin cambios de aplicación, SQL, RPC, migraciones, datos ni Supabase productivo. No se repiten suites por cambio exclusivamente documental.
- Evidencia: matriz `docs/architecture/VISURA-15-MATRIZ-DECISION-AUTORIDAD-SINCRONIZACION-001.md`, rama `lab/visura15-sincronizacion-listados-20261208`; actualización de este checkpoint existente. Hora verificada: 22:32:51 Europe/Madrid.
- PR #130: abierta y en borrador; sin merge ni publicación. Main y producción intactos.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: precisar reapertura y motivos obligatorios; después continuar D4–D8. Mantener bloqueada cualquier integración hasta aprobar el contrato técnico.


## Decisión funcional D3 · abandono sin reapertura · 2026-12-08 22:33:36 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Se conserva el checkpoint existente; no se crea ID nuevo.
- Actuación: registrar la confirmación expresa del responsable: el cierre por abandono es definitivo.
- Decisión: una carga marcada como `ABANDONADA` se cierra definitivamente y no puede reabrirse. Se mantiene la asignación original; no hay reasignación. La decisión no modifica los dos resultados de cierre de D1.
- D3: no reasignación, abandono con cierre definitivo, sin reapertura y sin motivos obligatorios quedan resueltos funcionalmente.
- Estado: DOCUMENTACIÓN LAB ACTUALIZADA. Sin cambios de aplicación, SQL, RPC, migraciones, datos ni Supabase productivo. No se repiten suites por cambio exclusivamente documental.
- Evidencia: matriz `docs/architecture/VISURA-15-MATRIZ-DECISION-AUTORIDAD-SINCRONIZACION-001.md` y checkpoint existente `docs/checkpoints/VISURA-15-CP-REDISENO-PROPUESTA2-20261207-001.md`, rama `lab/visura15-sincronizacion-listados-20261208`. Hora verificada: 22:33:36 Europe/Madrid.
- PR #130: abierta y en borrador; sin merge ni publicación. Main y producción intactos.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: continuar con D4–D8. Mantener bloqueada cualquier integración hasta aprobar el contrato técnico.


## Decisión funcional D3 · abandono sin motivos obligatorios · 2026-12-08 22:34:33 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Se conserva este checkpoint; no se genera ID nuevo.
- Actuación: registrar la aclaración expresa del responsable: no hace falta dar motivos para abandonar o cerrar una carga.
- Decisión: el cierre por abandono no exige motivo, justificación ni catálogo de causas. La carga derivada que no pueda completarse se marca ABANDONADA y se cierra definitivamente; no se reabre ni se reasigna. Se conservan los estados finales diferenciados de D1.
- Estado: D3 RESUELTA FUNCIONALMENTE; D1–D3 aceptadas y D4–D8 pendientes. Solo documentación LAB; no se modifican aplicación, SQL, RPC, migraciones, datos ni Supabase productivo.
- Evidencia: matriz y checkpoint actualizados en la rama lab/visura15-sincronizacion-listados-20261208. Sin nuevas suites por cambio exclusivamente documental.
- PR #130: OPEN / DRAFT, merged=false; sin publicación. Main y producción intactos.
- Hora: 2026-12-08 22:34:33 Europe/Madrid, verificada mediante fuente horaria.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: abordar D4–D8 y aprobar el contrato técnico antes de implementar integración.


## Alineación final de D3 · 2026-12-08 22:35:20 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN. Orden matriz VISURA-15-AUDITORIA-RECUPERACION-001; distribución VISURA-00-DIST-F2-001. Mismo checkpoint, sin nuevo ID.
- Actuación: alinear la regla general de auditoría y la recomendación técnica para dejar explícito que el motivo es opcional, nunca obligatorio, y retirar D3 de los pendientes funcionales.
- Evidencia: matriz actualizada; commit de alineación `0816ff9b7b0e250310e5715c8c831efaa45860d6`; blob verificado `550d247aa6f890e00ffe39ab461bbb491b9483f5`. PR #130 actualizada y verificada: OPEN / DRAFT, `merged=false`.
- Estado: documentación LAB consistente; D1–D3 aceptadas y D4–D8 pendientes. Sin cambios de aplicación, SQL, RPC, migraciones, datos, main ni Supabase productivo. No se repiten suites por cambio exclusivamente documental.
- Hora: 2026-12-08 22:35:20 Europe/Madrid, verificada.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: abordar D4–D8 y aprobar el contrato técnico antes de implementar integración.


## Decisión funcional D4 · catálogo maestro de operarios · 2026-12-08 22:36:12 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Se conserva este checkpoint; no se genera ID nuevo.
- Actuación: registrar la confirmación expresa del responsable sobre la titularidad del catálogo maestro.
- Decisión aceptada: el Panel de Cargas es propietario del catálogo maestro de operarios. Control de Cargas utilizará una correspondencia con ese catálogo; no mantendrá una fuente maestra independiente ni identidades paralelas.
- Pendiente de D4: definir quién valida/autoriza las correspondencias y cómo se gestionan altas, bajas o cambios del catálogo. No se infieren responsables ni se automatizan emparejamientos.
- Estado: D4 PARCIALMENTE DEFINIDA. D1–D3 aceptadas; D5–D8 pendientes. Solo documentación LAB; sin cambios de aplicación, SQL, RPC, migraciones, datos ni Supabase productivo.
- Evidencia: matriz y checkpoint actualizados en la rama lab/visura15-sincronizacion-listados-20261208. Sin suites nuevas: cambio exclusivamente documental.
- PR #130: OPEN / DRAFT, merged=false; sin publicación. Main y producción intactos.
- Hora: 2026-12-08 22:36:12 Europe/Madrid, verificada.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: precisar quién autoriza las correspondencias y su gestión ante cambios del catálogo.


## Decisión funcional D4 · autoridad de correspondencias · 2026-12-08 22:37:37 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- ID de orden: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Se conserva el checkpoint existente; no se genera ID nuevo.
- Actuación: registrar la respuesta expresa del responsable: «Administrador».
- Decisión: el administrador del sistema autoriza las correspondencias entre el catálogo maestro de operarios, propiedad del Panel de Cargas, y Control de Cargas. Control de Cargas no crea ni valida correspondencias por iniciativa propia.
- Pendiente de D4: definir el procedimiento operativo ante altas, bajas y cambios del catálogo o de las correspondencias. No se infieren automatizaciones ni permisos adicionales.
- Estado: D4 definida en titularidad y autoridad; procedimiento de cambios pendiente. D1–D4 aceptadas en su alcance definido; D5–D8 pendientes. Solo documentación LAB; sin cambios de aplicación, SQL, RPC, migraciones, datos, main ni Supabase productivo.
- Evidencia: matriz y checkpoint actualizados en la rama lab/visura15-sincronizacion-listados-20261208. PR #130 OPEN / DRAFT, merged=false. No se ejecutan suites por cambio exclusivamente documental.
- Hora: 2026-12-08 22:37:37 Europe/Madrid, verificada.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: concretar el procedimiento de altas, bajas y cambios; después abordar D5.


## Recomendación aceptada · gobierno del catálogo de operarios · 2026-12-08 22:39:47 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- ID de orden: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Se conserva el checkpoint existente; no se genera ID nuevo.
- Actuación: registrar la recomendación solicitada por el responsable y aceptada mediante «Lo que recomiendes».
- Decisión D4: el Panel de Cargas mantiene el catálogo maestro. El administrador del sistema autoriza altas, bajas, modificaciones y correspondencias. Los responsables de módulo pueden solicitar cambios, pero no aprobarlos. Control de Cargas consume únicamente el catálogo y las correspondencias autorizados; no mantiene un maestro ni identidades paralelas.
- Control documental recomendado: registrar solicitante, solicitud, autorización administrativa, fecha y aplicación efectiva. Ningún cambio entra en vigor antes de la autorización. No se implementa todavía un flujo ni automatización técnica.
- Estado: D4 RESUELTA FUNCIONALMENTE EN TITULARIDAD Y GOBIERNO. D1–D4 aceptadas; D5–D8 pendientes. Solo documentación LAB; sin cambios de aplicación, SQL, RPC, migraciones, datos, main ni Supabase productivo.
- Evidencia: matriz y checkpoint actualizados en la rama lab/visura15-sincronizacion-listados-20261208. PR #130 OPEN / DRAFT, merged=false. No se ejecutan suites por cambio exclusivamente documental.
- Hora: 2026-12-08 22:39:47 Europe/Madrid, verificada.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: abordar D5; mantener cualquier implementación de catálogo/sincronización bloqueada hasta aprobar el contrato técnico.
