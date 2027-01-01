> **16/12/2026 · 0.3.76 (rama `feat/apodos-panel-completo-20261216`).** Apodos en todo el panel de cargas (tarjetas, detalle, listado de preparación), en la app principal (lista, detalle, revisión), report.mjs, aisle-matrix y listas R7. Nuevos PONTE (variante con Ponte) y SANTI. `apodosEquipo` para varios nombres. CSV del historial mantiene nombre completo.

> **16/12/2026 · 0.3.73 (rama `feat/matriculas-apodos-orden-bultos-20261216`).** Impresión de cargas (cargasImprimibles) y matrículas ordenadas por total de bultos desc (`src/orden-bultos.mjs`: declaredTotal, si no actualTotal; sin dato al final). Matrículas: columna Bultos y apodos.

> **16/12/2026 · 0.3.71 (rama `feat/controlar-cargas-en-bloque-20261216`, BORRADOR pendiente de OK).** Panel de hojas de carga: botón «✓ Carga controlada (n)» junto a «Preparación + frío» que cierra con una sola confirmación las cargas seleccionadas y visibles no finalizadas (`controlledMany` en `src/prueba3-tiempos.mjs`, mismo RPC `visura_p3_comando` tipo «controlada» que el botón individual). Sin cambios en Supabase. Reversión: revertir el commit.

> **17/12/2026 · 0.3.97 (rama `fix/cabecera-impresion-cortada-20261217`, BORRADOR pendiente de OK).** Impresión de cargas: el renglón «APODO: MATRÍCULA» y «DESTINO» salía cortado (top:-5mm fuera del folio). Ahora la hoja original baja 10 mm (máx. 259 mm) y el renglón va en ese hueco, sin cortarse ni tapar la casilla del transportista. `plateOf` ignora «Huecos» y textos sin números (el PDF sin matrícula).

> **17/12/2026 · 0.3.96 (rama `feat/control-cargas-servidor-20261217`, BORRADOR pendiente de OK).** Control de Cargas lee las cargas publicadas de los últimos 7 días desde `kontrola_cargas` (productos ya guardados al publicar) y las une con las del móvil (`src/control-cargas-servidor.mjs`): misma hoja → la del móvil; distinta → la del servidor. Destino: ajuste manual del panel o `visura_p3_cargas.ruta`; sin destino → Coruña. Sin cambios en Supabase. Reversión: cerrar la PR.

> **17/12/2026 · 0.3.95 (rama `feat/vuelta-de-reparto-20261217`, publicada con OK de Jose).** Control de Cargas con dos pestañas: «Verificación de cargas» (día de trabajo, cambia a las 12:00) e «Incidencias de cargas» (fecha de hoy en Madrid, `fechaHoy`), para encontrar las cargas que vuelven del reparto; en Incidencias la tarjeta no abre la verificación (solo botón «Incidencias»). Sin Supabase. Reversión: cerrar la PR.

> **16/12/2026 · 0.3.70 (rama `feat/incidencias-recepcion-20261216`, BORRADOR pendiente de OK).** Control de incidencias al volver el camión: botón «Incidencias» bajo cada carga con preparación finalizada en Control de Cargas (`src/incidencias-recepcion*.mjs`); operario anota (falta/sobrante con cantidad preparada de la carga, recibida y diferencia; cambiado; rotura con foto); responsable/administrador revisa con resultado, comentario e historial; resumen con filtros y CSV. Sin Business Central. Migración NUEVA `20261216082154_visura_incidencias_recepcion.sql` (tablas `visura_inc_incidencias`, `visura_inc_eventos`, bucket privado `visura-incidencias`): **aplicada en producción el 16/12/2026 con el OK de Jose (versión 20261216082154); app aún sin publicar**. Reversión: cerrar la PR; si se aplica, borrar solo los objetos `visura_inc_*` y el bucket.

> **16/12/2026 · 0.3.69 (rama `fix/apodo-leo-dijkstra-20261216`).** Variante del PDF «LEONARDO GERMAN DIJKSTRA FERNANDEZ» → LEO.

> **15/12/2026 · 0.3.68 (rama `fix/apodos-mayusculas-variantes-20261215`).** Apodos en MAYÚSCULAS (también los no listados), variantes del PDF (JAYRO, GISTRA, DOPICO) y tolerancia de hasta 2 letras sin ambigüedad.

> **15/12/2026 · 0.3.67 (rama `feat/apodos-hoja-repartos-20261215`).** La hoja de repartos (deliverySheetHTML) usa también los nombres cortos de `src/apodos-repartidores.mjs` para repartidor y acompañantes.

> **15/12/2026 · 0.3.66 (rama `feat/apodos-hojas-frio-20261215`).** Las hojas de frío (ficha individual y listado FRÍO) imprimen el nombre corto del repartidor según la lista de Jose (`src/apodos-repartidores.mjs`). Sin lista → nombre completo.

> **15/12/2026 · 0.3.65 (rama `feat/etiquetas-imprimir-directo-20261215`).** «Etiquetas de carga»: botón «Imprimir etiquetas» (iframe oculto + print(); en iOS PWA instalada, compartir el PDF para «Imprimir», igual que admin.mjs). Reversión: revertir el commit.

> **15/12/2026 · 0.3.64 (rama `feat/etiquetas-hoja-vertical-20261215`).** «Etiquetas de carga» acepta también la «Hoja de carga» vertical (detecta «Observaciones:»): una etiqueta por carga con ruta del repartidor, observaciones y nº de carga. Probado con LP26-23480 (FC 146, AMASARTE 146). Reversión: revertir el commit.

> **15/12/2026 · 0.3.63 (rama `feat/etiquetas-carga-20261215`, pendiente de OK del propietario para fusionar).** Nueva tarjeta Preparación → «4. Etiquetas de carga» (`src/etiquetas-carga.mjs`, `src/etiquetas-carga-ui.mjs`): importa una o varias «Hojas de carga agrupado por cliente» y descarga un PDF A4 con 2 etiquetas por folio (ruta, cliente, nº de carga, en rojo), sin repetir cliente+carga. Solo local: sin Supabase, sin migraciones, sin almacenamiento. Probado con la hoja real LP26-23466 (7 clientes, 4 folios). Reversión: revertir el commit.

> **10/12/2026 · 0.3.60 (publicación autorizada por el propietario).** «Preparación de cargas» vuelve a abrir el panel PRUEBA_3 rediseñado. Se retira la tarjeta R5 del menú (código y datos locales de R5 conservados). Corregido `warehouse is not defined` en `openPrueba3Cargas`, que impedía cargar el panel fuera de iPhone/iPad. La rama `lab/visura15-r5-recuperacion-20261210` no se ha fusionado. Reversión: revertir este commit.

> **ADENDA OPERATIVA — FLUJOS PARALELOS (26/10/2026; decisión vigente, implementación pendiente).** La carga validada/publicada debe habilitar PREPARACIÓN y VERIFICACIÓN a la vez. El picking se registra en las pistolas de Business Central y VISURA no conoce su progreso; por ello la verificación no requiere preparador asignado ni preparación iniciada/finalizada en VISURA. Ver la especificación prioritaria [REGLA_FLUJOS_PREPARACION_VERIFICACION_PARALELOS.md](REGLA_FLUJOS_PREPARACION_VERIFICACION_PARALELOS.md). Las reglas antiguas que obligan a terminar preparación antes de verificar o a cerrar preparación al cerrar verificación quedan **superadas**, no deben aplicarse para desarrollos nuevos. No hay migraciones aplicadas ni despliegues autorizados por esta adenda.

# KONTROLA — Ficha maestra de continuidad

> **DECISIÓN DE PRIORIDAD ALTA (25/10/2026):** se inicia KONTROLA desde cero **en datos de operación y PDF nuevos**, no en código. Se renuncia a migrar, conciliar o recuperar los PDF y registros antiguos de Control de Cargas. NO borrar datos históricos; simplemente quedan fuera del alcance de implantación. A partir del arranque, los PDF que genere KONTROLA se moverán **periódicamente y manualmente** a una carpeta OneDrive de empresa; nombre y frecuencia aún no indicados. Ver [PLAN_ARCHIVO_ONEDRIVE.md](PLAN_ARCHIVO_ONEDRIVE.md). Esta decisión prevalece sobre las secciones históricas de migración/reconciliación de esta ficha.

**Actualización:** 25 de octubre de 2026
**Repositorio:** https://github.com/josegude-ux/KONTROLA
**Rama principal del desarrollo en curso:** cursor/verificacion-fisica-cargas-8ba0
**PR de trabajo:** https://github.com/josegude-ux/KONTROLA/pull/2
**PR de Fase 1:** https://github.com/josegude-ux/KONTROLA/pull/1
**Versión del código de esta rama:** 0.3.19

> La aplicación funcional vive en ramas de desarrollo: main no debe tomarse como punto de partida para rehacerla. No fusionar a main ni aplicar migraciones a producción sin autorización.

## Decisiones de negocio consolidadas

- Perfiles OPERARIO y ADMINISTRADOR, autenticados de forma individual.
- KONTROLA comparte el proyecto Supabase de Control de Cargas, pero utiliza tablas y un bucket propios. INVENTA dispone de otra base independiente.
- Business Central es externo: los PDF se descargan manualmente, la preparación física se registra con las pistolas de BC y las regularizaciones se realizan manualmente en BC. KONTROLA no escribe allí.
- La vista de consulta de una carga NO debe iniciar el reloj; solo el botón explícito de iniciar preparación.
- Una preparación se cierra manualmente, por cambio a otra carga, o al finalizar la verificación de la misma carga si sigue abierta.
- El preparador nunca puede verificar su propia carga. La verificación guarda cantidades por línea, diferencias y auditoría.
- Al completar todas las líneas, la verificación cierra la carga incluso si hay incidencias por regularizar.
- El administrador importa/revisa los PDF, genera la hoja procesada, la imprime y publica la carga para los operarios.
- El PDF original se conserva; la impresión operativa corresponde al documento calculado/modificado.
- El panel separa Coruña (COR_01_COR) de Ferrol (COR_02_NAR), sin mezclar cargas. Un almacén desconocido queda pendiente de clasificación.
- El diseño visual existente es el estándar obligatorio. No rediseñar pantallas ni romper coherencia; las propuestas futuras se distinguen de las reales.
- Queda pendiente definir con el usuario un rediseño específico de los totales/listados por pasillos: NO inventarlo ni desplegarlo unilateralmente.

## Componentes ya presentes en código de la PR #2

- Inicio de sesión, perfil servidor y control de roles; PWA para uso móvil.
- Consulta documental por pasillos y búsqueda de productos y cargas.
- Inicio explícito de preparación, finalización manual y por cambio de carga.
- Verificación física independiente con registro de cantidades, progreso, incidencias, cierre y regularización administrativa.
- Clasificación Coruña/Ferrol y permisos de almacén configurables.
- Módulo de revisión documental y hallazgos para la importación administrativa.
- Motor de lectura PDF, generación de hoja procesada y funciones de impresión/descarga en navegador.
- Paneles administrativos de actividad, incidencias, documentos pendientes y resumen por zona.
- Tres migraciones SQL que crean/extienden tablas, funciones, restricciones y permisos específicos de KONTROLA.
- Pruebas unitarias y pruebas de integración PostgreSQL con concurrencia.

El código disponible NO implica que se haya comprobado todavía el funcionamiento completo sobre el Supabase real ni con impresoras y dispositivos empresariales.

## Reparaciones realizadas directamente desde GitHub (25/10/2026)

- Se eliminó la dependencia no disponible de ripgrep en los scripts de integración, usando grep estándar.
- Se corrigió la carrera entre dos reservas simultáneas de un mismo PDF en la función kontrola_reservar_importacion: ON CONFLICT DO NOTHING cubre tanto la restricción única de hash como la de ruta.
- Se restauró y corrigió el script de concurrencia después de revisar los registros de CI.
- Se añadió un bloqueo de seguridad al ejecutor test:db: solo acepta bases llamadas kontrola_test o kontrola_test_* y rechaza servidores remotos definidos mediante PGHOST.
- Todo se realizó en la rama de la PR #2, sin fusionar ni tocar producción.

## Pruebas verificadas en GitHub Actions

- Antes de los arreglos: las 48 pruebas de JavaScript pasaban, pero el job de integración fallaba por la utilidad ausente y posteriormente se reprodujo una colisión real de importación concurrente.
- Tras la corrección y restauración de los scripts, el workflow de GitHub para el commit 0d581bb4460a26c8eb842af26df8a5bf8969d583 finalizó con resultado SUCCESS.
- Tras añadir la barrera contra uso accidental en bases no aisladas, el workflow del commit d9c296feb2d3d94e43c6df3fcfc1189acd83a9b5 también terminó SUCCESS.
- El pipeline ejecuta npm ci, comprobaciones de sintaxis, pruebas JavaScript, migraciones reales sobre un PostgreSQL 16 temporal, flujo SQL y pruebas de concurrencia.
- La ejecución en CI utiliza únicamente datos ficticios y un contenedor temporal. NO equivale a instalar migraciones en el proyecto Supabase empresarial ni a un E2E con móviles reales.

## Limitaciones y trabajo pendiente

1. Verificar y aplicar las migraciones en un Supabase de pruebas autorizado o rama aislada que no afecte a producción; comprobar diferencias entre PostgreSQL temporal y servicios completos de Supabase.
2. Probar con credenciales de pruebas y dos operarios diferentes la matriz completa de roles, acceso a almacenes, seguridad RLS, Storage privado, preparación y verificación.
3. Verificar importación con PDF reales autorizados de ambas zonas. En CI se usan PDF generados de prueba, no se deben publicar documentos reales en este repositorio público.
4. Probar impresión desde iPhone/Android/Windows con impresoras del almacén y confirmar los ajustes específicos necesarios.
5. Verificar que el procesamiento documental corresponde exactamente a las reglas del motor de Control de Cargas y que INVENTA/Control de Cargas permanecen intactos.
6. Confirmar compatibilidad de actualizaciones PWA y recuperación de tareas frente a cortes de red en dispositivos reales.
7. No presentar la versión 0.3.1 como lista para producción hasta estas pruebas.
8. Mantener la separación estricta entre proyectos y no introducir ninguna automatización de Business Central.

## Continuación recomendada

Continuar trabajando directamente en GitHub sobre la PR #2, priorizando correcciones verificables y usando GitHub Actions como sistema de pruebas. No duplicar trabajo ni pedir a Cursor que reconstruya la aplicación. Documentar en esta ficha cada hito. Cualquier cambio o coste en Supabase debe autorizarse separadamente, especialmente si se trata de una rama de desarrollo que genere cargos.


## Decisión posterior sobre navegación (25/10/2026)

El usuario ha definido **KONTROLA como aplicación principal de operarios**: **Control de Cargas** y **Control de Tanques** serán submenús de KONTROLA, no accesos separados. INVENTA mantiene interfaz propia aunque se estudie un Supabase y autenticación comunes. Tanques sigue en pausa; no se activa ni se migra todavía. **Decisión expresa del usuario: ocultar completamente Control de Tanques en la interfaz y en los menús, sin siquiera mostrar «Próximamente», hasta que esté operativo y se apruebe su incorporación.** Antes de implementar menús hay que revisar el detalle de las pantallas, y conservar el diseño y lógica existentes.

Plan acordado y siguientes fases: [PLAN_NAVEGACION_MODULAR.md](PLAN_NAVEGACION_MODULAR.md). Ninguna base real se modifica por esta decisión.

## Hito de desarrollo v0.3.3 (25/10/2026)

- Control de Cargas añade un **Historial y resumen** en el submenú, utilizando el RPC de lectura `kontrola_panel_cargas` y los permisos de almacén vigentes.
- Filtros por fecha, estado, búsqueda de ruta/repartidor/matrícula/código. Orden por fecha de carga descendente, peso y código; fechas ausentes en último lugar.
- Resumen de cargas, peso, referencias, cargas cerradas e incidencias pendientes, siempre calculado sobre los resultados filtrados.
- «Consultar cargas» y detalles desde el historial quedan en **modo de solo lectura**, sin botones de iniciar/finalizar preparación y con salvaguardas en los manejadores del cliente. Las operaciones de preparación siguen en su acceso específico.
- El submenú de Tanques continúa **completamente oculto**.
- Se añadieron `src/history.mjs`, pruebas unitarias, controles de navegación y recursos al caché PWA. Versión prevista 0.3.3.
- **GitHub Actions validado** en ejecución `40178757357`, commit `22c3e106def7863a547bd90cd4e47fb6beb87dc2`: **58 pruebas JavaScript correctas y 0 fallidas**; migraciones SQL aisladas y prueba de concurrencia completadas. No sustituye pruebas E2E móviles/Supabase real.
- **No fusionado a `main` ni desplegado en Supabase.** El modo de consulta es una protección de interfaz, no sustituye RLS y validaciones de servidor.

### Seguridad de selección de almacén (v0.3.3)

- Se descartan respuestas asíncronas obsoletas en listas de preparación, listas de verificación, resumen del operario e historial si cambia almacén o usuario durante la solicitud.
- La CI incluye un test de regresión para evitar que los resultados de una zona se muestren después de pasar a otra.

## Hito v0.3.4 — Exportar e imprimir resúmenes de Control de Cargas

- Se han comparado funciones de Control de Cargas original v0.5.26 con KONTROLA. Se mantiene el motor documental y KONTROLA no incorpora controles manuales de picking ni cambios de estado desde las consultas.
- En **Historial y resumen**, el operario puede descargar un CSV para Excel con las cargas filtradas del almacén autorizado; codificación UTF-8 con BOM, separador punto y coma, comillas escapadas y neutralización de fórmulas de celdas. No incluye los PDF originales.
- Puede abrir un informe imprimible con totales, filtros y filas autorizadas; impresión mediante el navegador o guardar PDF, sin editar los documentos originales.
- Exportación e impresión desactivadas hasta concluir la lectura y cuando el filtro no devuelve resultados.
- No se han creado tablas nuevas ni se han ejecutado migraciones en producción.
- **Prueba confirmada**: GitHub Actions `40179638638` en commit `d649da8e34e87f5d8e80f9f72af3a2878ce3fbe1`: **62 pruebas JavaScript correctas, 0 fallidas**, migraciones SQL en entorno descartable y concurrencia verificadas. Las pruebas sobre PostgreSQL temporal no sustituyen pruebas reales con Supabase Auth, Storage ni impresoras iPhone.
- La versión 0.3.4 está guardada en la rama de PR #2; **no se ha fusionado ni publicado como actualización de la aplicación instalada**.

## Revisión documental v0.3.5 (25/10/2026)

- En la importación desde administración, KONTROLA consulta la carga vigente y pide confirmación antes de reservar un PDF distinto para el mismo código si la carga aún no ha comenzado; la carga en curso, preparada, verificada o cerrada no se ofrece como sustituible.
- Un SHA-256 de PDF previamente reservado para otro código se rechaza directamente en la nueva migración `20261027_kontrola_revision_documental_segura.sql`.
- Reutilizar una importación de un documento histórico no puede anunciarlo como revisión vigente; la publicación de revisión nueva conserva la revisión anterior en `kontrola_carga_revisiones`.
- Mantiene la validación en la función servidor contra sustituciones con preparación iniciada, independientemente del navegador.
- El módulo `src/import-policy.mjs` está precargado en el Service Worker, con caché nuevo `kontrola-integral-v036`.
- Pruebas añadidas: `tests/integration/revisions.sql` (revisiones 1 y 2, archivo renombrado, documento cruzado y bloqueo al comenzar preparación) y `tests/import-policy.test.mjs`.
- **No se ha desplegado ninguna migración en Supabase empresarial**, ni se ha fusionado a `main`. Todavía faltan pruebas sobre Auth, Storage y dispositivos reales.


## Continuación integral: versiones 0.3.6–0.3.8 (25/10/2026)
- **v0.3.6:** `src/admin-revisions.mjs` y `src/revision-diff.mjs`; historial visual de revisiones, comparación de datos de transporte y referencias incluso duplicadas, PDF históricos mediante enlaces privados de duración limitada.
- **v0.3.7:** `src/business-date.mjs`; informes de zona según fecha local Europe/Madrid, evitando desfases UTC y contemplando el horario de verano. Las peticiones de Administración ignoran resultados obsoletos tras cambiar de almacén o sesión.
- **v0.3.8:** `src/import-batch.mjs` e importación secuencial de hasta 20 documentos PDF; cada resultado se informa, los duplicados SHA siguen protegidos por RPC, las revisiones quedan pendientes y no hay publicación automática. Un mismo código repetido dentro de un lote se rechaza para revisión individual. Debe validarse la experiencia iPhone y los límites de memoria reales.
- **CI verificada:** run `40182749152`, commit `11de1cfd161d66d32a4e6c5e32021c820855e7d7`, **81 tests JS correctos, 0 fallidos**, cuatro migraciones en PostgreSQL temporal, workflow documental y concurrencia aprobados.
- Se elaboraron [24+ casos de aceptación](PRUEBAS_ACEPTACION.md), [matriz de cierre](MATRIZ_CIERRE_DESARROLLO.md) y [borrador de manual para operarios](MANUAL_USUARIO_BORRADOR.md).
- **Límites no resueltos:** estadísticas por operario con perfiles, impresión por lotes de PDF originales, planificación/ejecución autorizada de migración de historiales locales y datos en OneDrive, pruebas auténticas de Supabase Auth/Storage, validación AirPrint e iPhone y manual PDF con capturas reales. No afirmar fin integral hasta cerrarlos.
- Las cuatro migraciones siguen exclusivamente en control de versiones; **no se aplicaron a Supabase de producción**. Se mantienen sin cambios INVENTA, Control de Cargas original y Tanques, que permanece oculto.


## Fase integral: v0.3.9–0.3.11 (25/10/2026)

- **v0.3.9:** estadísticas por trabajador mediante la nueva RPC `kontrola_estadisticas_operarios(text,date)`, `src/admin-stats.mjs` y panel Administración. Solo el rol administrador consulta nombres y tiempos; el servidor valida roles, fecha local Europe/Madrid y almacén. Tareas abiertas se muestran sin agregar segundos no confirmados. Probadas cinco migraciones SQL y permiso denegado a operarios.
- **v0.3.10:** `src/legacy-audit.mjs` y `src/admin-legacy.mjs` permiten analizar un backup JSON original de Control de Cargas **exclusivamente en navegador** y sin mutar bases. Detectan duplicados de código/hash, ausencias de fecha, tiempos incompletos y comprobaciones pendientes. Los PDF originales NO van incluidos en el backup y permanecen localmente en IndexedDB; no se autoriza ninguna migración todavía.
- **v0.3.11:** `src/admin-print-batch.mjs` imprime en un solo documento hasta diez **hojas de preparación procesadas** autorizadas por almacén, sin alterar PDF originales ni iniciar relojes. La **impresión conjunta de PDF originales** permanece pendiente: no confundir ambos resultados.
- **Pruebas verificadas:** v0.3.9 run `40185693214` con 84 tests JS y cinco migraciones aprobadas; v0.3.10 run `40186172545` con 89 tests JS y cinco migraciones aprobadas. Comprobar la CI final de v0.3.11 antes de declararla validada.
- **Pendientes de finalización:** impresiones vectoriales de PDF originales por lote, inventario y comparación con los historiales del teléfono/OneDrive, verificación Supabase Auth/Storage en entorno autorizado, AirPrint real, manual PDF con capturas reales y aceptación funcional.
- **Inviolables:** no tocar Supabase de producción, no fusionar `main`, no generar servicios de pago, no activar Tanques, no editar INVENTA ni Control de Cargas original. Las nuevas migraciones se quedan en la PR hasta aprobación expresa.


## Seguridad de cierre de sesión — v0.3.12
- Se vacían también vistas ocultas al salir: datos de operarios, actividad, detalle, productos, resultados de verificación, estados, formularios e informe mostrado.
- `createAdminController().clearSensitive()` limpia revisión documental, historial de versiones, estadísticas, impresión por lotes y auditoría de JSON. Invalida solicitudes asíncronas de esos módulos.
- Se bloquea la salida manual durante importaciones en curso; el cierre de Supabase se comprueba por `error` antes de comunicar éxito. Si falla, se mantiene la sesión y se muestra el error.
- `tests/session-cleanup.test.mjs` incluye regresiones de limpieza de datos e incidencias de cierre.
- GitHub Actions validó **97 pruebas correctas y 0 fallidas** en la ejecución `40187723603` (commit `bda5f2df7b01ac71cbef496e9ce13aaa4f677d74`), incluidas cinco migraciones aisladas y concurrencia. Son pruebas de CI, no validación de Safari/Supabase reales.
- **Pendiente:** prueba con dos cuentas distintas en el mismo iPhone y sesión invalidada remotamente; no se ha desplegado la rama ni cambiado datos empresariales.


## Conciliación legacy sin escritura — v0.3.13

- `src/legacy-reconcile.mjs`: comparador puro por códigos del backup antiguo con metadatos del panel actual; clasifica duplicados, ausencias en almacén, coincidencias parciales, campos diferentes e información incompleta.
- `src/admin-reconcile.mjs`: botón de Administración que lee el JSON local (12 MB máximo), valida el formato con el auditor preexistente y consulta **solo** `kontrola_panel_cargas` con `p_almacen` seleccionado y autorización RLS/RPC. Invalida resultados si cambia usuario o almacén. El JSON no se envía al backend ni se guarda automáticamente en KONTROLA.
- **Prohibido asumir identidad de PDF por coincidencia de código y metadatos**: el panel no devuelve SHA-256. Faltan además datos de historiales horarios y PDF en IndexedDB de cada móvil. Los códigos no encontrados pueden existir en otro almacén no consultado.
- La nueva interfaz es de consulta y no ofrece botones de migración, restauración ni sobrescritura. La auditoría de copias preexistente continúa igual.
- Pruebas `tests/legacy-reconcile.test.mjs` incluidas. **CI confirmada**: ejecución `40188458388`, commit `17c2d732bea75275d7996fea30bfe3c6f200e553`; 104 pruebas JS correctas, 0 fallidas, cinco migraciones en PostgreSQL temporal y prueba de concurrencia aprobada.
- Pendientes: cotejo con una copia autorizada real, inventario del contenido local de cada dispositivo, pruebas con Supabase Auth/Storage y plan de restauración/migración con autorización y reversión. La PR #2 permanece sin fusionar; **no se tocó producción**.


## Recuperación local y voluntaria de PDF — v0.3.14 y v0.3.15
- Inspección de esquema histórico confirmado en Control de Cargas original `printing.mjs`: IndexedDB `control_cargas_movil_originales`, object store `originales`, claves `LPyy-nnnnn` (activa) y `LPyy-nnnnn::SHA256` (revisión).
- v0.3.14: `src/legacy-originals.mjs` inventaría únicamente **claves**, sin abrir los blobs, con `readonly/openKeyCursor`. Si el almacén no existe, un upgrade sería abortado. No hay consultas de red.
- v0.3.15: `recuperarPdfOriginalLocal` lee solo un archivo elegido explícitamente y comprueba su cabecera PDF y SHA-256; rechaza revisiones históricas si su huella no coincide. `src/admin-originals.mjs` ofrece botones individuales para guardar copia mediante enlace temporal de descarga, sin eliminar o transmitir datos.
- **Limitación iPhone:** origen/partición de almacenamiento distinta entre Safari y PWA instalada; un escaneo vacío no acredita pérdida de originales. Quedan pendientes pruebas físicas y copia independiente desde el contenedor del Control de Cargas original.
- Los PDF siguen sin trasladarse automáticamente a KONTROLA y **no hay migraciones de datos ni aplicaciones desplegadas**. Cualquier recuperación real requiere intervención/consentimiento explícito del administrador.

## Cambio de alcance vigente — KONTROLA 0.3.16

- Se inicia con documentos y operaciones **nuevos**. No se arrastra el historial antiguo ni se exige migrarlo o conciliarlo.
- El panel legacy de migración y recuperación queda **oculto en la interfaz**; los módulos anteriores permanecen en control de versiones, sin utilizar para el nuevo arranque.
- Los PDF nuevos generados por KONTROLA se archivarán **periódicamente** en la carpeta de OneDrive que la empresa elija. Por ahora el movimiento es manual desde Archivos del iPhone tras **Imprimir / Guardar PDF**; no hay integración automática ni eliminaciones de documentos.
- La impresión conjunta de hojas procesadas seguirá disponible para preparar lotes de PDF, sin confundirlos con originales BC.
- El documento normativo es `docs/PLAN_ARCHIVO_ONEDRIVE.md`. El protocolo de aceptación se ha ajustado para dejar fuera migraciones y exigir pruebas del archivo OneDrive.
- No se modificó ninguna base ni se ejecutaron migraciones de producción.


## Hito operativo — v0.3.17: archivo periódico de PDF nuevos

- `src/archive-period.mjs` aplica filtros opcionales por fecha, valida periodos y crea la carátula de relación de cargas con textos escapados. No guarda archivos ni marca un traslado a OneDrive como efectuado.
- `src/admin-print-batch.mjs` incorpora selección de periodo, nombre propuesto, selección rápida de diez cargas y carátula como primera página antes de las hojas procesadas; impresión manual a PDF.
- La descarga alternativa de la barra se etiqueta **Descargar HTML** para no confundirla con un PDF real.
- Se eliminó el panel legacy del HTML y sus inicializadores del controlador activo, así como los seis módulos obsoletos del precaché. Las implementaciones antiguas se conservan en el repositorio, sin activación desde la app.
- Las pruebas históricas ahora verifican que esas pantallas NO se puedan abrir desde la app.
- **CI validada:** GitHub Actions `40191583046` (commit `d81d88403b27e698e9c9d9cbb2d1d57c00548000`): **123 tests, 123 OK, 0 fallidos**; cinco migraciones PostgreSQL de prueba y concurrencia superadas.
- **Sin cambios en Supabase real, OneDrive real, INVENTA, Control de Cargas original, Tanques o rama main.** El archivado por iPhone/Archivos/OneDrive necesita validación física.


## Ampliación del archivo por lotes — v0.3.18

- Petición expresa: **grupos de al menos veinte** hojas cuando existan suficientes cargas. Se establece capacidad de **hasta 20 por PDF**, generando tantos grupos consecutivos como haga falta. El último puede tener menos.
- `MAX_HOJAS_ARCHIVO=20` centraliza los límites de la carátula, el nombre de archivo y los botones.
- `admin-print-batch.mjs`: al pulsar varias veces «Seleccionar siguiente grupo de hasta 20 cargas», avanza 20 posiciones en la lista filtrada y luego vuelve al principio; **no registra que se hayan archivado**.
- `archive-period.mjs`: los nombres codifican de forma reversible todos los números de carga del grupo sin el prefijo `LP` ni el guion. Se ordenan, se validan y caben dentro de los 255 caracteres.
- Los PDF son informes de **hojas procesadas**, no el original de Business Central. Los archivos aún deben guardarse manualmente en Archivos y trasladarse a la carpeta OneDrive autorizada, sin borrado automático.
- Riesgo pendiente de prueba física: la impresión de 20 hojas con muchos productos podría ocupar más páginas o memoria en Safari. No declarar garantizada la impresión real hasta comprobarlo.


## Protección del PDF frente a cambios concurrentes — v0.3.19

- `src/archive-snapshot.mjs`: verificación pura de hasta veinte cargas antes de imprimir. Bloquea ausencias, códigos repetidos, almacenes distintos, ausencia de cantidades positivas y discrepancias entre datos seleccionados y datos recién recibidos.
- `src/admin-print-batch.mjs`: **segunda RPC `kontrola_panel_cargas`** al pulsar preparar impresión; comprueba usuario/almacén/filtro/selección tras la respuesta y utiliza filas actuales para carátula y hojas. Si hay cambios, informa y obliga a actualizar.
- Mejora de impresión en `index.html`: cabecera repetida en tablas multipágina, líneas de productos sin cortes intencionados.
- `tests/archive-snapshot.test.mjs`: regresiones de lote vigente, cantidades, transporte, desaparición, almacenes, cero mercancía y formato de impresión.
- No se cambia ni escribe información empresarial; el origen de los datos sigue siendo una RPC con comprobación de permisos. No se autoriza ninguna migración o despliegue.
- Validar físicamente en iPhone tras la publicación autorizada de una versión de prueba, especialmente rendimiento con 20 cargas extensas y correcto archivado en OneDrive.


## Protocolo obligatorio de actualización continua de esta ficha (25/10/2026)

**Decisión expresa del responsable:** cada modificación de KONTROLA debe dejar esta ficha maestra actualizada **en el mismo cambio de GitHub**, sin esperar al final de una fase, sesión o conversación.

1. Antes de modificar código, SQL, configuración, interfaz, pruebas o documentación funcional, leer esta ficha en la rama de trabajo y comprobar el último commit, PR y estado de CI. Respetar las decisiones vigentes, incluidas las posteriores que prevalezcan sobre notas históricas.
2. Por **cada modificación**, actualizar `docs/CONTINUIDAD.md` en el **mismo commit** que los archivos afectados, o en una operación inseparable de la misma PR antes de darla por terminada. No declarar completado un cambio sin ficha actualizada y comprobada en GitHub.
3. Añadir una entrada cronológica con: fecha; versión si cambia; rama y PR; objetivo y decisión de negocio; archivos/componentes alterados; comportamiento anterior y nuevo; pruebas realizadas y resultado (distinguiendo CI de pruebas reales); riesgos y limitaciones; lo pendiente y siguiente paso. Incorporar el SHA final del commit mediante enlace o referencia posterior si no puede conocerse dentro del propio commit.
4. Si un intento falla, se revierte o queda incompleto, documentarlo también claramente, indicando qué se ha revertido, qué permanece y cómo recuperarlo. Nunca presentar pruebas pendientes como superadas.
5. Si se modifica el alcance o una decisión aprobada, registrar explícitamente qué regla sustituye, desde cuándo y por qué. Conservar la trazabilidad; no sobrescribir silenciosamente acuerdos anteriores.
6. Al cerrar cada intervención, comprobar en GitHub que el código y la ficha están sincronizados y comunicar el commit, el resultado de pruebas y los pendientes. Si falla la actualización de la ficha, el trabajo no se considera cerrado.
7. Mantener la ficha **solo en KONTROLA**, en la rama/PR de desarrollo correspondiente. No alterar INVENTA, Control de Cargas, Tanques, Business Central, `main` ni producción sin autorización específica. No introducir secretos, PDF empresariales ni datos personales en la ficha pública.

**Aplicación inmediata:** este protocolo rige para todas las modificaciones posteriores a su incorporación, incluyendo las realizadas por agentes Cursor u otros asistentes. La ficha no sustituye las pruebas ni la revisión humana.


## Preparación de publicación gratuita para pruebas en iPhone (25/10/2026)

- **Decisión:** priorizar pruebas de KONTROLA en Safari/iPhone sin contratar Cursor ni servicios de pago. La unificación futura de las bases de Supabase se mantiene como objetivo, pero se pospone su ejecución. Los datos existentes son de prueba según el responsable; no se han borrado ni modificado.
- **Rama y PR:** `cursor/verificacion-fisica-cargas-8ba0`, PR #2. **Versión de aplicación:** 0.3.19, sin cambio funcional.
- **Archivos modificados en el mismo commit:** `.github/workflows/pages.yml` (nuevo) y esta ficha `docs/CONTINUIDAD.md`.
- **Antes:** no existía una automatización de publicación de la versión avanzada en GitHub Pages. **Después:** un workflow prepara exclusivamente `index.html`, `styles.css`, `manifest.webmanifest`, `sw.js`, `version.json`, `src/`, `assets/` y `vendor/` y solicita su despliegue en Pages cuando se actualice esta rama o se lance manualmente. Ejecuta `npm ci`, `npm run check` y comprobación de dependencias antes de publicar.
- **Seguridad:** el sitio web será público como recurso estático; no contiene claves privadas y la aplicación conserva su inicio de sesión. Esto **no sustituye** RLS/Storage/Auth ni valida permisos de la base. No publicar PDF reales en GitHub. La configuración de cliente existente apunta al proyecto Supabase compartido con Control de Cargas, sin alterarlo.
- **Estado de pruebas:** workflow añadido; ejecución de GitHub Actions, URL final, habilitación de Pages en Settings, autenticación real, importación de PDF y uso en Safari/iPhone **pendientes de comprobar**. No declarar despliegue exitoso hasta ver un run exitoso y abrir la URL.
- **Condición externa:** el administrador del repositorio debe seleccionar `Settings → Pages → Build and deployment → Source: GitHub Actions` si todavía no está configurado. La publicación puede fallar hasta entonces.
- **Sin cambios:** no se ha fusionado `main`, ni ejecutado migraciones, ni modificado INVENTA, Control de Cargas, Tanques o Business Central.
- **Siguiente paso:** comprobar ejecución de Pages, obtener URL real, abrir en Safari, añadir a pantalla de inicio y verificar primero navegación; después revisar cuentas, esquema KONTROLA y cargas PDF de prueba antes de ejecutar operaciones persistentes.


## Diagnóstico de GitHub Pages (25/10/2026)

- **Rama/PR:** `cursor/verificacion-fisica-cargas-8ba0`, PR #2. **Versión:** 0.3.19 (sin cambios de aplicación).
- **Motivo:** workflow Pages `40195392936` falló dos veces antes de ejecutar pasos; CI `40195396194` terminó correctamente. GitHub informa cero pasos ejecutados, sin aprobaciones de despliegue pendientes. No hay causa raíz confirmada.
- **Cambio:** `.github/workflows/pages.yml` divide el trabajo original en `build` (sin entorno protegido: checkout, npm ci, check, vendor, dist, artefacto) y `deploy` (dependiente de build, entorno `github-pages`, deploy-pages). Se elimina `configure-pages`, que requiere acceso de configuración y no es imprescindible cuando Pages ya está habilitado.
- **Validación:** pendiente del nuevo run de Actions; verificar que `build` arranca y si `deploy` falla por protección de entorno, rama autorizada o permisos.
- **Límites:** no se tocan Supabase, datos, otras aplicaciones, ni ramas base; no hay migraciones ni publicación confirmada.

## 2026-10-25 — Corrección de pendientes de atención (GitHub Pages)
- Rama: `cursor/verificacion-fisica-cargas-8ba0`; versión de interfaz: 0.3.19.
- Error observado en iPhone, Administración: `invalid UNION/INTERSECT/EXCEPT ORDER BY clause`.
- Antes: RPC `kontrola_necesitan_atencion` ordenaba un UNION ALL por `creado_en` (nombre de columna no admitido en ese contexto).
- Después: migración incremental `20261029_kontrola_fix_orden_atencion.sql` sustituye únicamente la RPC, ordenando por la posición de salida `ORDER BY 6`.
- Validación pendiente: aplicar migración a Supabase compartido y comprobar RPC desde sesión autenticada; no se modifica ningún dato de otras aplicaciones.

## 2026-10-25 — Impresión diaria sin fechas manuales
- Rama `cursor/verificacion-fisica-cargas-8ba0`, versión UI 0.3.19.
- Solicitud: imprimir solo cargas del mismo día; eliminar filtros Desde/Hasta de impresión por lotes.
- Antes: impresión por periodos arbitrarios y archivo OneDrive mezclados en un mismo formulario.
- Después: `src/admin-print-batch.mjs` filtra estrictamente por fecha del almacén (`Europe/Madrid`) tanto al mostrar como al verificar antes de imprimir; `index.html` elimina filtros; conserva selección máxima de 20, validación del servidor y PDF procesado. Archivo OneDrive sigue siendo manual e independiente.
- Prueba añadida en `tests/admin-print-batch.test.mjs`; ejecución CI pendiente.
- No se modifica Supabase, INVENTA ni Control de Cargas.

## 2026-10-25 — Control automático de generación y reimpresión
- Rama `cursor/verificacion-fisica-cargas-8ba0`; sin alterar versión 0.3.19.
- Nuevo `supabase/migrations/20261030_kontrola_impresiones.sql`: historial por carga/usuario/almacén/fecha, RPC de estado y registro atómico con bloqueo de concurrencia; solo administradores; sin acceso directo a la tabla.
- `src/admin-print-batch.mjs` excluye de la impresión normal las cargas ya generadas y ofrece Reimprimir sin confirmación adicional; registra el intento justo antes de abrir la vista imprimible. `index.html` incorpora el control.
- Limitación: Safari no informa del éxito físico de la impresora; se registra intento de generación, no impresión efectiva. Si falla, reimprimir. Si la vista no abre tras registrar, se puede reimprimir.
- No modifica tablas ni datos de INVENTA o Control de Cargas. Pendiente: aplicar migración y verificar CI y despliegue.

## 2026-10-25 — Actualización de pruebas de impresión
- Ajustados tests obsoletos de filtros Desde/Hasta a impresión exclusivamente del día; comprobación del control Reimprimir y agrupación máxima 20.
- Antes: CI fallaba por expectativas antiguas y escapes erróneos en expresiones regulares; después: pruebas actualizadas. Pendiente resultado CI.

## 2026-10-25 — Prueba de fecha de impresión robusta
- Sustituidas dos expresiones regulares mal escapadas por verificaciones literales `includes` en test de impresión diaria; sin cambios funcionales.

## 2026-10-25 — Corrección de lectura de PDF en Safari
- Error real reportado con 18 PDFs: `pdf.destroy is not a function`.
- `src/pdf.mjs`: conservar `PDFDocumentLoadingTask` de PDF.js y destruir el loading task en `finally` en lugar del documento proxy. Evita transformar una lectura correcta en fallo al liberar recursos.
- No se importan automáticamente documentos ni se publican cargas; datos existentes sin cambios. Pruebas de GitHub pendientes.

## 2026-10-25 — CI: última expectativa obsoleta
- `tests/archive-period.test.mjs` comprobaba `from,to` aunque la impresión ahora usa `today,today`. Actualizada aserción literal sin modificar la lógica de producción.

## 2026-10-25 — 0.3.20: renovación de caché Safari
- El usuario continúa viendo `pdf.destroy is not a function` tras publicar corrección. No está confirmado si es error histórico en pantalla o módulo antiguo cacheado.
- `sw.js` cambia clave de caché v050 a v051 y pasa a network-first con fallback offline para recursos de mismo origen, incluidos módulos dinámicos; antes era cache-first y conservaba módulos antiguos indefinidamente.
- Actualizados `src/config.mjs`, `version.json`, `index.html` a 0.3.20 para distinguir despliegue nuevo. Sin cambios de base de datos.
- Pendiente CI y prueba manual en Safari de importación de un PDF.

## 2026-10-25 — Orden operativo de Administración
- Solicitud: importación de PDF como primera acción visible al entrar a Administración, y paneles ordenados según flujo de trabajo.
- `index.html`: se reordena únicamente el DOM de las ocho secciones, sin cambiar IDs, botones, funciones ni datos. Orden: Importar/procesar/revisar/publicar, Resumen y almacén, Necesitan atención, Archivo periódico, Imprimir hojas, Actividad operario, Incidencias, Historial revisiones. Los controles de importación aparecen primero.
- Pruebas CI y despliegue pendientes.

- Ajuste final de orden: Importación primero, Resumen segundo, Necesitan atención tercero, Impresión cuarto, Actividad quinto, Incidencias sexto, Historial séptimo y Archivo OneDrive al final.

## 2026-10-25 — Administración compacta por botones
- `index.html`: navegación con ocho botones, Importar PDF seleccionado por defecto; cada panel mantiene IDs y funciones, los demás quedan ocultos.
- `src/admin.mjs`: conmutación de pestañas y restablecimiento a Importar PDF al entrar; no altera datos.
- `styles.css`: diseño compacto responsive con dos columnas de botones en iPhone.
- Pendiente CI, despliegue y comprobación visual en Safari.

## 2026-10-25 — Desbloqueo de publicación 0.3.20
- Sincronizadas versiones `package.json`, `package-lock.json` y pruebas de navegación con `src/config.mjs`, `version.json` y caché v051.
- El fallo previo de CI era la versión desincronizada, no el menú compacto. Pendiente verificación final.

## 2026-10-25 — Botones operativos de Administración
- `src/admin.mjs`: cada botón de menú ahora inicia su acción: Importar abre selector de archivos iPhone; Pendientes, Impresión, Operarios, Incidencias y Resumen actualizan datos; Historial enfoca búsqueda. Archivo OneDrive muestra instrucciones, sin conexión automática.
- Seguridad: no se importa sin selección y pulsar Procesar, no se publica ni imprime automáticamente; preserva autorizaciones y revisión.
- Pendiente CI y publicación.

## 2026-10-25 — Diagnóstico de errores de importación y visualización móvil
- Confirmado en la función Supabase `kontrola_reservar_importacion`: el mensaje «Metadatos de importación inválidos» se produce por código LP, SHA-256 o tamaño fuera de límites. El parser puede devolver el nombre del archivo cuando no detecta LP.
- `src/admin.mjs`: comprobación explícita del formato LP antes de reservar, con mensaje útil y sin modificar registros existentes; evita errores genéricos en PDFs no identificables.
- `styles.css`: cabecera de revisión flexible, evita desbordamiento de almacén/estado en iPhone.
- `assets/kontrola.svg`: reduce el espacio excesivo antes de la A final.
- No se rellenan ubicaciones ni se publican cargas automáticamente. Pruebas y despliegue pendientes.

## 2026-10-25 — Extracción de ubicaciones PDF.js
- `src/core.mjs`: reconoce ubicaciones fragmentadas en varios textos PDF.js, admite sufijos de más de un dígito y conserva la regla de buscar solo en la misma fila, a la izquierda del SKU. No asigna ubicaciones de otras filas.
- `tests/core-warehouse.test.mjs`: pruebas para ubicación fragmentada y prevención de asignación de otra fila.
- Las cargas existentes no se alteran automáticamente. Pendiente CI y despliegue.

## 2026-10-25 — Pendientes abre revisión real
- `src/admin.mjs`: al pulsar una importación pendiente, cambia automáticamente a Importar PDF, carga la revisión seleccionada y desplaza la pantalla a ella. Antes se cargaba en un panel oculto, sin feedback visible.
- No publica ni aprueba documentos. Pendiente CI/despliegue.

## 2026-10-25 — Revisión compacta e informe BC bajo demanda
- Se eliminan las fichas y campos de edición de líneas en la pantalla de revisión. Se muestra un resumen de referencias, ubicaciones pendientes y otros avisos.
- Avisos de ubicaciones agrupados en una única confirmación; se conservan todos los hallazgos originales para trazabilidad y la validación de publicación.
- Nuevo botón «Informe ubicaciones BC»: tabla imprimible y descargable en HTML con línea, SKU, descripción, cantidad, unidad y espacio para anotaciones. Corrección exclusivamente manual en Business Central.
- No se modifica BC, ni se publican cargas, ni se alteran datos ya guardados. Pruebas/despliegue pendientes.

## 2026-10-25 — Informe BC imprimible
- Tabla de incidencias con bordes, columnas legibles, encabezados repetidos y filas no partidas al imprimir varias páginas.
- Se oculta el aviso de archivado OneDrive de hojas operativas cuando se muestra el informe de correcciones de BC; se restaura para hojas de preparación.
- Sin cambios en datos ni publicación. Pendiente validación CI.

## 2026-10-25 — Estado vacío de impresión en iPhone
- Confirmado en Supabase que hay cero cargas publicadas; la lista vacía es correcta y no implica pérdida de PDF pendientes.
- `src/admin-print-batch.mjs`: estado vacío explicativo y ocultación de botones de selección, impresión y reimpresión sin cargas disponibles.
- `index.html`: explicación abreviada, con referencia al apartado Pendientes.
- Sin saltar revisión ni publicar automáticamente. Pendiente CI y despliegue.

## 2026-10-25 — Corrección de prueba CI
- `tests/archive-period.test.mjs`: se actualiza la expectativa del texto de ayuda de impresión («Máximo 20 hojas por grupo»), conservando las comprobaciones funcionales de agrupación.
- La prueba de despliegue fallaba por el texto antiguo tras compactar la interfaz; sin cambios de lógica de negocio.

## 2026-10-25 — Identificación de códigos LP fragmentados
- `src/core.mjs`: admite códigos LP que PDF.js divide en fragmentos, guiones y espacios; para archivos solo numéricos exige fecha de carga y número explícito en el contenido antes de reconstruir el código.
- `tests/core-warehouse.test.mjs`: pruebas para LP fragmentado y rechazo de identificadores deducidos sin evidencia.
- No se importan datos automáticamente ni se alteran registros existentes. Pendiente CI.

- Ajuste adicional: prioridad de año de cuatro cifras en fecha BC para evitar interpretar 2026 como 20.

## 2026-10-25 — Resultado de importación compacto
- `src/admin.mjs` e `index.html`: tras procesar varios PDF, el resumen queda visible y los mensajes completos de error se muestran bajo demanda en un desplegable, con nombre de archivo y motivo.
- Evita listas rojas enormes en Safari iPhone, sin ocultar información ni modificar validaciones o datos.
- Pendiente CI y despliegue.

## 2026-10-25 — Avisos no bloqueantes y matrícula destacada
- La revisión ya no exige confirmar ubicaciones ni advertencias una por una: solo muestra errores graves y conserva el resto de hallazgos en el registro/informe BC.
- `src/admin.mjs`: guardar revisión confirma administrativamente los avisos no críticos para cumplir el contrato RPC, sin afirmar que estén corregidos en BC; los errores graves siguen bloqueando.
- `src/app.mjs`: matrícula destacada y campo Bultos; muestra guion cuando no existe cifra explícita fiable, sin confundir referencias ni unidades con bultos.
- Pendiente añadir extracción fiable de bultos a la cadena PDF→Supabase→panel; no inventar cantidades.

- `styles.css`: matrícula en pastilla de alto contraste y bultos como dato secundario en las tarjetas.

## 2026-10-25 — Siguiente acción inmediatamente después de publicar
- `index.html`: «Publicar carga» deja paso, justo debajo, a «Generar hoja de preparación» y «Imprimir varias cargas», sin desplazarse a otro menú.
- `src/admin.mjs`: el bloque posterior solo se muestra cuando la carga está publicada; no permite generar la hoja antes de publicar. El acceso a lotes abre directamente la pestaña de impresión y actualiza las cargas.
- Se ocultan los botones de guardar/publicar ya ejecutados para evitar confusión. Sin publicación automática ni cambios en BC.
- Pendiente CI y despliegue.

## 2026-10-25 — Bultos de Business Central (extracción y persistencia)
- Analizados diez PDF reales de BC. El total de bultos es la primera cifra del renglón «TOTAL:» de MERCANCÍA, excluyendo las columnas de devoluciones y los bloques CONTROL ENVASES/PALETS. Un PDF puede tener varios almacenes, por lo que se conserva el desglose por almacén.
- Migración aplicada a Supabase `kontrola_bultos_bc_total_mercancia`: campo `kontrola_cargas.bultos`, restricción no negativo, recuperación segura de cargas ya publicadas mediante importación vigente verificada y hash coincidente, trigger para nuevas publicaciones, RPC compatible `kontrola_panel_cargas_v2` (la original permanece).
- `src/core.mjs`: `bultos` explícitos a partir de `declaredTotal` calculado por coordenadas en el bloque MERCANCÍA; `src/admin.mjs`: se transporta al JSON de importación; `src/app.mjs` y `src/admin-print-batch.mjs`: consulta de RPC v2, con bultos visibles en tarjetas.
- No se cambian PDF originales, cantidades, revisiones, estados ni procesos de otras aplicaciones. Sin datos contrastados se muestra «—».
- Verificar CI y publicación GitHub Pages.

## 2026-10-25 — Orden de productos por pasillo y formato
- En la consulta de preparación, cada pasillo ordena primero CAJA/CJ y después BOTELLA/BOT, con cantidad de bultos descendente dentro de cada formato. Otros formatos aparecen a continuación. En empates, ubicación y referencia para estabilidad.
- `src/logic.mjs`: función compartida `ordenarLineasPasillo` y aplicación en `agruparPasillos`; `src/report.mjs`: el informe impreso aplica exactamente el mismo orden.
- Pruebas en `tests/logic.test.mjs` y `tests/report.test.mjs`. No se alteran cantidades, pasillos, estados, BC ni Supabase.
- Pendiente CI y despliegue.

## 2026-10-25 — Selector directo de revisiones en Importar PDF
- Se añade un selector compacto «Cambiar de carga pendiente» sobre la revisión, con actualización manual. Carga directamente revisiones pendientes o aprobadas del almacén activo, sin volver al listado ni cambiar de pestaña.
- Los cambios sin guardar se advierten antes de abandonar una revisión. La selección nunca publica ni guarda automáticamente. Solo carga el registro elegido y mantiene el resto de flujos.
- `src/admin.mjs`, `index.html`; selector refrescado al abrir administración y cambiar almacén. No hay cambios en Supabase ni otras aplicaciones.
- Pendiente CI y despliegue.

## 2026-10-25 — Impresión por día de publicación, no por fecha documental BC
- Problema confirmado: cargas publicadas el 25/10 tenían fechas BC del 23/10 y 26/10 y la lista de impresión estaba vacía.
- Migración `kontrola_impresion_por_fecha_publicacion`: RPC `kontrola_panel_cargas_impresion` con `publicado_en`, respetando permisos por almacén, estado publicada y RPC anteriores.
- `src/admin-print-batch.mjs`: filtra por día de publicación Europe/Madrid, mantiene máximo 20, no duplica impresiones, valida nuevamente la carga en servidor antes de generar hojas procesadas; fecha documental BC sigue visible como dato informativo.
- Sin modificación de cargas ni otros proyectos. Pendiente CI y despliegue.

## 2026-10-25 — Selección y publicación manual de cargas pendientes de cualquier fecha
- En Administración → Pendientes se consultan todas las importaciones en revisión/aprobadas del almacén, independientemente de la fecha BC. Contador, selección de aprobadas, selección total y publicación explícita tras confirmación.
- Cada carga con errores permanece sin publicar y ofrece acceso a revisión. Publicación individual mediante RPC existente, errores por carga no bloquean las demás. Aviso con acceso directo desde Impresión.
- Archivos: `src/admin.mjs`, `index.html`; sin cambios en otras aplicaciones ni publicación automática. Pendiente CI.

## 2026-10-25 — Corrección aislada de regresión CI de impresión
- Actualizadas únicamente las pruebas `tests/admin-print-batch.test.mjs`, `tests/archive-period.test.mjs` y `tests/archive-snapshot.test.mjs` para reconocer la RPC `kontrola_panel_cargas_impresion` y el filtro de cargas publicadas por `publicado_en` en `Europe/Madrid`.
- Se mantienen las comprobaciones de autorización, almacén, límite de 20 hojas, revalidación de lotes y ausencia de escrituras sobre documentos originales.
- No se modifica código de aplicación, Supabase, INVENTA, MOVENTA ni despliegue. Rama aislada de corrección; CI pendiente de verificar después del commit.

## 2026-10-25 — Activación de CI para PR de corrección en rama de desarrollo
- El workflow `.github/workflows/ci.yml` solo escuchaba PR hacia `main` y `desarrollo/fase-1-operario`; por ello el PR #3 dirigido a `cursor/verificacion-fisica-cargas-8ba0` no generaba ejecución.
- Se añade exclusivamente la rama activa a los destinos `pull_request`, preservando los anteriores y sin ampliar los disparadores `push`.
- Cambio de infraestructura de pruebas sin alteraciones de lógica operativa, Supabase, INVENTA ni MOVENTA. Pendiente comprobar ejecución y resultado de GitHub Actions.

## 2026-10-25 — CI de pushes en rama operativa
- Se incorpora `cursor/verificacion-fisica-cargas-8ba0` al disparador `push` de `.github/workflows/ci.yml`, además del disparador de PR ya existente. Se conserva la rama `desarrollo/fase-1-operario`.
- Objetivo: verificar cada nuevo commit directo o integración posterior en la rama operativa; no modifica aplicación, datos, despliegues ni permisos.
- Cambio aislado en PR; pendiente validación de CI y aprobación de integración.

## 2026-10-25 — Corrección de acceso a reimpresión cuando no hay hojas nuevas
- Hallazgo por inspección: el control Reimprimir se ocultaba si la lista normal estaba vacía, incluso cuando había cargas publicadas hoy con intentos de impresión registrados.
- Se muestra Reimprimir cuando existe al menos una carga publicada hoy con intentos previos; se mantiene oculta cuando no hay ninguna.
- Se añade prueba de regresión; sin migraciones, cambios de permisos, despliegue ni alteración de documentos originales. Pendiente CI y revisión del PR.

## 2026-10-25 — Propuesta de conservación de cargas finalizadas durante 90 días
- Se documenta en `docs/POLITICA_RETENCION_CARGAS.md` una propuesta de archivo lógico y elegibilidad para revisión de eliminación solo tras 90 días completos desde la finalización verificable.
- Se protegen cargas no finalizadas, incidencias, bloqueos y dependencias; no se habilita borrado automático ni manual.
- Cambio documental aislado sin migraciones, despliegues ni modificaciones de Supabase, INVENTA o MOVENTA. Pendiente revisión y autorización de cualquier implementación.

### 2026-10-25 — Inventario de dependencias para retención
- Se amplía `docs/POLITICA_RETENCION_CARGAS.md` con relaciones verificadas en migraciones y tests: carga cerrada con incidencias pendientes, verificaciones, eventos, preparación, historial documental, impresión y Storage.
- No se ha acreditado una marca de cierre definitivo: bloquear elegibilidad hasta auditar el esquema real y la RPC de finalización. Sin cambios SQL, datos ni borrados.

### 2026-10-25 — Evaluador conservador aislado (propuesta sin activar)
- `src/archive-eligibility.mjs`: función pura sin acceso a Supabase que solo evalúa criterios acreditados y 90 días exactos en UTC; ante datos ausentes o ambiguos deniega.
- `tests/archive-eligibility.test.mjs`: casos de borde, incidencias, fecha ausente/futura/sin zona y dependencias.
- NO conectado a interfaz, backend ni borrado; los campos de entrada son contrato propuesto, NO columnas verificadas del esquema. No activa archivo ni elimina datos.

### 2026-10-25 — Selector de presentación para futuro archivo lógico (no conectado)
- `src/archive-view.mjs`: selector puro para vistas activas, archivadas y todas, sin llamadas de red ni escritura. Solo `archivado === true` acredita archivo; campo ausente permanece visible en activas para evitar ocultaciones accidentales.
- `tests/archive-view.test.mjs`: seis pruebas de filtros, valores ambiguos, vista inválida y ausencia de mutación.
- `archivado` es un contrato de presentación propuesto, NO una columna de Supabase acreditada. Sin conexión a RPC, interfaz, migraciones, eliminación ni despliegue. El filtrado de permisos debe continuar en el servidor.

### 2026-10-25 — Integración conservadora del selector en lecturas (pendiente revisión)
- `src/app.mjs`: conecta `filtrarArchivoLogico` a las respuestas de los RPC ya existentes: cargas operativas usa `activas`; historial usa `todas`.
- Sin columna `archivado` confirmada, las cargas existentes mantienen la misma visibilidad; solo `archivado === true` en respuesta autorizada excluye una carga del listado activo.
- No crea selector visual de archivadas ni escribe en Supabase; el historial sigue sujeto al RPC y permisos existentes. No equivale a archivo lógico operativo completo.

### 2026-10-25 — UI administrativa para archivo (pendiente de backend)
- Pestaña Archivo de cargas: código, archivar y restaurar, confirmación, errores y bloqueo durante la solicitud.
- Llama a RPC `kontrola_cambiar_archivo` solo cuando el administrador actúa; si falta la RPC, muestra error sin afirmar éxito.
- Backend de PR #11 sigue siendo propuesta sin aplicar. Pendiente consulta de archivadas, pruebas y despliegue.

### 2026-10-25 — Rama de integración de archivo (sin despliegue)
- Se ha consolidado `src/admin.mjs` e `index.html` de `feat/admin-archivo-ui-20261025`, backend SQL propuesto y las pruebas de `feat/archivo-rpc-segura-20261025`.
- Corrección preventiva: no archivar antes de 90 días desde la última actualización de una incidencia, aunque `cerrada_en` sea anterior. Este criterio conservador protege regularizaciones posteriores.
- La migración sigue en `supabase/proposals/` y NO se aplica automáticamente en CI ni Supabase; pendiente validar SQL real, RPC de panel y autorización.
- No realizar borrado automático, no modificar INVENTA ni MOVENTA.

### Pruebas reales del archivo lógico en PostgreSQL aislado
- `tests/integration/archive.sql` crea casos de archivo temprano rechazado, archivo tras 92 días simulados en BD aislada, listado, idempotencia, restauración, auditoría y denegación a operario.
- `tests/integration/run.sh` aplica exclusivamente en su BD efímera de pruebas la propuesta de `supabase/proposals/` después de las pruebas existentes. No despliega en Supabase.
- Pendiente comprobar que esta nueva ejecución de GitHub Actions pase; ninguna migración real aplicada.

### CI archivo — corrección de permisos ejecutables
- GitHub Actions del commit `b384f8e` falló con salida 126 al iniciar pruebas de base de datos: el archivo `tests/integration/run.sh` fue reemplazado con modo no ejecutable `100644`.
- Restaurado modo ejecutable `100755`. Aún no se considera validada la integración hasta ejecución CI correcta.

### Corrección del test de auditoría
- CI detectó denegación de lectura directa de `kontrola_archivo_eventos` bajo rol `authenticated`, que es la restricción buscada. El test pasa a `reset role` únicamente para comprobar la auditoría con privilegios del runner local, y vuelve al rol autenticado antes de probar la API. No se conceden permisos nuevos.

### CI archivo — confirmación de modo ejecutable
- El commit de test reintrodujo accidentalmente `100644` en `tests/integration/run.sh` por utilizar una base de árbol antigua; se vuelve a forzar `100755` junto con el test y documentación actuales.

### Ampliación de pruebas integradas de retención
- Tras CI real favorable con 171 pruebas y `archive=passed`, se incorporan dos escenarios adicionales de PostgreSQL aislado: rechazar incidencia regularizada muy recientemente y rechazar incidencia aún pendiente aun con carga antigua.
- Ningún cambio de datos en Supabase. Pendiente validar el CI de esta ampliación.

### Corrección del test de incidencias (PL/pgSQL)
- La ejecución de GitHub Actions detectó dos bloques DO escritos con delimitadores `$` en vez de `$$`. Se han corregido en `tests/integration/archive.sql`. Pendiente CI del nuevo commit.

### Corrección definitiva de delimitadores SQL del test
- El reemplazo JavaScript anterior interpretó `$$` en la cadena de sustitución como un solo `$`. Ahora el reemplazo se realiza mediante función para conservar los dos caracteres literales. Pendiente CI.

### 2026-10-25 — Integración de estados archivados en listados
- La RPC propuesta `kontrola_codigos_archivados(p_almacen)` devuelve solo códigos archivados del almacén permitido a usuario autenticado. Se revoca a anon y PUBLIC.
- `src/app.mjs` consulta este estado junto con las RPC de panel existentes, superpone `archivado` por código y filtra cargas activas. Historial conserva todas y marca cuáles están archivadas.
- Si falla alguna RPC, los listados fallan de forma segura, evitando mostrar cargas archivadas como activas. Requiere aplicar backend antes de fusionar desplegar esta interfaz.
- Pendiente CI aislado; Supabase real sin modificar.

### Pruebas SQL de visibilidad por archivo
- `tests/integration/archive.sql` comprueba la RPC `kontrola_codigos_archivados` en los estados archivado y restaurado de una carga real dentro de la base temporal.
- No hay cambios en Supabase real. Pendiente validación CI del último commit.

### Archivo lógico — Migración desplegada y canonizada (25/10/2026)
- Aplicada con éxito mediante el conector de Supabase al proyecto de pruebas `control-cargas-movil` (`oevetnszmfxeukcncwji`). Se verificaron 13 cargas existentes, 0 archivadas y 0 eventos de archivo tras la aplicación. Los cinco campos nuevos y las tres RPC están presentes.
- Se incorpora copia canónica del SQL aplicado en `supabase/migrations/20261031_kontrola_archivo_logico_seguro.sql`, y el runner CI pasa a ejecutarlo dentro de las migraciones normales (seis en total), sin ejecución duplicada desde `supabase/proposals`.
- Pruebas de PostgreSQL real aislado completadas previamente en PR #14; tras cambiar la ruta canónica se requiere CI nuevo. Operaciones autenticadas contra Supabase real no comprobadas aún.
- No hay eliminación automática ni migración a INVENTA/MOVENTA.

### 2026-10-25 — Archivo lógico integrado y migración aplicada (estado verificado)
- PR #14 **fusionado** en rama operativa `cursor/verificacion-fisica-cargas-8ba0`; merge `a5920ed5a51b216b249c1516ffbe3f73a2f8737c`. La interfaz de archivo/restauración, consulta de archivadas, estado de archivo en paneles, migración canónica y pruebas SQL están integrados.
- GitHub Actions sobre el merge: **173/173 pruebas correctas**, cero fallos; `KONTROLA_DATABASE_OK migrations=6 ... archive=passed`.
- Migración aplicada a Supabase de pruebas `control-cargas-movil` (`oevetnszmfxeukcncwji`), verificada la existencia de las 3 RPC y los 5 campos de archivo. Datos conservados: **13 cargas**, **0 archivadas**, **0 eventos de archivo** tras migrar.
- Las 3 RPC permiten ejecución a `authenticated` y no a `anon` según la inspección de permisos. Las operaciones de escritura comprueban administrador y almacén dentro de `SECURITY DEFINER`.
- PR #11 y #13 cerrados sin fusionar al estar sustituidos por PR #14 (sin borrar ramas ni datos). PR #10 continúa independiente pendiente de valorar.
- **Pendiente de validación manual:** abrir la PWA con una sesión real de administrador y de operario para comprobar experiencia de usuario, despliegue de frontend y autorización del endpoint. No se ha archivado ninguna carga real.
- Política: nunca eliminar automáticamente, 90 días mínimos de cierre definitivo y actividad de incidencia, conservar eventos y permitir restauración administrada.

### 2026-10-25 — Mejora del listado tras archivo/restauración
- Al completar `kontrola_cambiar_archivo`, se ejecuta `refreshArchivedLoads()` para reflejar el nuevo estado del listado sin pulsar Actualizar.
- No se modifica el backend ni la política de 90 días. Pendiente comprobar CI y prueba visual manual autenticada.

### 2026-10-25 — Protección de datos archivados al cerrar sesión
- `src/admin.mjs` limpia código, mensajes y tabla de archivadas en `clearSensitive()`.
- `archiveGeneration` invalida los resultados de RPC iniciadas antes del cierre; el callback tardío no puede reinsertar datos en la interfaz.
- Sin cambios de Supabase o datos de cargas. Pendiente CI y revisión manual.

### Pruebas de purga del archivo administrativo
- `tests/archive-session.test.mjs`: verifica mediante contrato estático que `clearSensitive()` purga el archivo y que las respuestas tardías de RPC se invalidan. CI las ejecuta con `node --test tests/*.test.mjs`.

### 2026-10-25 — Versión 0.3.21 preparada para publicación PWA
- Sin modificaciones de base de datos: actualiza `package.json`, `version.json`, los indicadores de versión de `index.html` y el identificador de caché de `sw.js` a `kontrola-integral-v052` para invalidar recursos antiguos.
- Objetivo: que la instalación PWA del **mismo origen de GitHub Pages** pueda recibir la interfaz de archivo y sus correcciones. Despliegue controlado por `.github/workflows/pages.yml` en la rama operativa, sujeto a configuración de GitHub Pages y a validación de la URL real.
- No se cambia el alcance ni la política del archivo, no se realiza borrado ni se despliega a `main`.

### 2026-10-25 — Alineación versión 0.3.21
- Actualizado `src/config.mjs` y test `tests/navigation.test.mjs` para que versión interna, manifiesto, package y caché SW coincidan. CI inicial del PR #18 detectó inconsistencia; se corrige antes de publicar.
\n### 2026-10-25 — Marcador ? de recogida no es incidencia\n- Confirmación de negocio: `?` en los productos de Business Central identifica **recogida**, no anomalía.\n- `analyzeDocument()` deja de generar advertencias `special_marker`; preserva `sourceContext` y cantidades.\n- Al abrir una importación anterior se excluyen únicamente los avisos heredados `special_marker` de la vista; guardar la revisión reescribe los hallazgos sin esos falsos avisos. Las demás incidencias siguen activas.\n- Pruebas cubren mercancía con recogida y filtrado selectivo de hallazgos antiguos. Sin eliminación de importaciones ni alteraciones directas en Supabase.\n
### 2026-10-25 — Publicación v0.3.22 de recogidas
- Versión de aplicación y caché PWA elevados a 0.3.22 y `kontrola-integral-v053`, incluyendo lockfile y prueba de navegación, para distribuir la corrección del marcador `?` a los dispositivos existentes sin reinstalar.

### 2026-10-25 — Totalización de hojas de preparación por pasillos
- `src/report.mjs` agrega una fila **TOTAL PASILLO** después de cada grupo, con número de referencias y suma de cantidades separada por unidad (CAJA, BOTELLA, etc.), sin mezclar unidades incompatibles.
- Mantiene el orden de mercancía, el filtro de cantidades positivas y el detalle original. La fila se imprime en iPhone/Android/Windows con `styles.css`, sin alterar PDFs BC ni datos persistidos.
- Pruebas en `tests/report.test.mjs` para varios pasillos, unidades mixtas, decimales, cero y escape HTML.

### 2026-10-25 — Mi actividad sin detalle de eventos y PWA 0.3.23
- Se elimina del inicio el detalle con fecha, hora y código de las últimas operaciones bajo «Mi actividad»; permanecen los cuatro contadores de disponibles, en preparación, por verificar y cerradas.
- `refreshOperatorDashboard` deja de consultar `kontrola_actividad` en esa pantalla. No se borra ni altera ningún evento almacenado ni el historial administrativo.
- `tests/navigation.test.mjs` comprueba que solo queda el resumen y se eliminó la consulta de eventos del inicio.
- Versión 0.3.23 y caché v054 para publicar la mejora, junto a los subtotales ya integrados, en los dispositivos instalados.

### 2026-10-25 — Portada KONTROLA visualmente alineada con INVENTA (v0.3.24)
- Estilo inspirado en la portada actual de INVENTA (`josegude-ux/INVENTA-`), con tarjetas amplias apiladas, fondos pastel, ilustraciones grandes basadas en símbolos del sistema, flechas circulares y bienvenida clara. No se copian recursos externos ni se modifica INVENTA.
- Solo modifica la estructura visual de `#homeView`: conserva IDs y eventos de Preparación, Verificación, Control de Cargas y Administración, sus permisos, selección de almacén y estadísticas. Otras pantallas operativas no se alteran.
- `styles.css` añade reglas confinadas a `#homeView`, accesibilidad de foco y responsive; prueba de contrato nueva para navegación y permisos.
- Publicación de PWA v0.3.24 mediante actualización de versión y caché v055; sin migraciones de Supabase ni pérdida de datos.

### 2026-10-25 — Ilustraciones tridimensionales en la portada v0.3.25
- Se reemplazan los cuatro emojis de Preparación, Verificación, Control de Cargas y Administración por ilustraciones 3D propias de mercancías/palet y lector, checklist, documentos y almacén, respectivamente.
- SVG locales en `assets/home/*-3d.svg`, incluidos en la precaché PWA para uso sin conexión. Conservan los cuatro IDs, los manejadores, los permisos por perfil y el diseño responsive.
- Versionado 0.3.25 y caché v056 con pruebas de existencia y de rutas de imágenes. Sin tocar INVENTA, Supabase, lógica de mercancías ni documentación original de Business Central.

### 2026-10-25 — Portada con recursos 3D reales de INVENTA (v0.3.26)
- Decisión del usuario: usar exactamente los recursos gráficos diseñados previamente en INVENTA, no recreaciones SVG. Fuente verificada en `josegude-ux/INVENTA-/main/assets/menu/{inventory-3d,consult-3d,management-3d,settings-3d}.webp`.
- KONTROLA referencia esos archivos públicos directamente sin modificarlos: Preparación inventario, Verificación consulta, Control de Cargas gestión de almacén y Administración gestión más engranaje. El código de INVENTA no se modifica.
- CSS replica la proporción de las tarjetas de INVENTA. La caché SW v057 intenta conservar los recursos externos para uso sin conexión después de la primera carga; si la red impide precargarlos, no bloquea la instalación. NOTA: las ilustraciones dependen de su URL pública original; pendiente de copia binaria local si se requiere independencia total.
- Preservados los ID, funciones, permisos y datos. PWA v0.3.26, pruebas y documentación actualizadas en mismo commit.

### 2026-10-25 — Ilustraciones 3D exclusivas KONTROLA v0.3.27
- Por decisión del usuario, no se reutilizan imágenes de INVENTA ni se repite la misma ilustración en diferentes tarjetas: se han creado cuatro escenas 3D nuevas y distintas.
- Nuevas ilustraciones WebP con transparencia en `assets/home/kontrola-{preparacion,verificacion,control-cargas,administracion}-3d.webp`: picking con escáner, inspección de mercancía, expedición con camión y panel administrativo.
- Se elimina del HTML toda referencia a los recursos WebP remotos de INVENTA; en la PWA se sustituye la precarga remota por precarga local en la caché `kontrola-integral-v058`. Las cuatro imágenes se sirven sin conexión tras la instalación.
- Se conservan identificadores de botones, control de permisos, selección de almacén, rutas y operaciones. Tests exigen cuatro archivos WebP reales con contenido diferente y precarga en el Service Worker.
- Actualización v0.3.27 de `version.json`, `src/config.mjs`, `index.html`, `package.json` y `package-lock.json` y documentación en el mismo commit. Supabase e INVENTA no se modifican.

- Ajuste de prueba: la ausencia de referencias externas de INVENTA se comprueba con cadena literal para evitar interpretaciones ambiguas de la barra `/` en expresiones regulares.

### 2026-10-25 — Recuperación de Preparación, visibilidad de datos y Volver uniforme (0.3.28)
- Incidencia comunicada: el usuario ve todos los contadores a cero y Preparación abre una interfaz diferente de la acordada. Consulta **solo lectura** de Supabase confirmó 14 cargas existentes (13 publicadas y 1 preparada), todas en COR_01_COR; no hubo borrado general ni se modifica la base de datos.
- Se restaura la regla de fase 1: al **seleccionar una carga publicada para Preparación**, `kontrola_iniciar_preparacion` registra automáticamente la apertura en el servidor y cierra la preparación anterior del mismo operario, conforme a la función SQL existente. Al abrir cargas finalizadas, cerradas, asignadas a otra persona o desde **Consultar cargas / Historial** no se inicia reloj ni se escribe nada.
- Cronómetro visual calculado desde `preparacion_inicio` confirmado por Supabase; el tiempo se mantiene en el servidor al navegar, se actualiza mientras se ve el detalle y se detiene visualmente al finalizar. En caso de error se muestra aviso claro y botón de reintento; no se simula un inicio exitoso.
- Se conserva filtrado por pasillos, referencias, unidades, PDF Business Central original y hoja procesada; nunca se marcan líneas de picking en KONTROLA.
- `Mi actividad` especifica siempre el almacén consultado, expone errores de RPC en lugar de enseñar falsos ceros, avisa cuando el almacén seleccionado no tiene cargas y añade control para actualizar. Sin acceso legítimo a un almacén no se muestran sus datos.
- Se crea un solo botón **«← Volver»** fijo arriba a la izquierda en `topbar`, visible en todas las vistas operativas salvo inicio. Conserva las rutas de retorno existentes: cargas, detalle, verificación, historial, administración (padre correcto) y ajustes. Los botones anteriores se mantienen internamente, ocultos para evitar duplicación. El visor de hoja procesada mantiene su propio Volver, ahora sticky.
- Sin SQL ni migraciones ni modificaciones a INVENTA o Business Central. `docs/CONTINUIDAD.md` y pruebas de contrato se actualizan en el mismo commit; release coherente v0.3.28, SW v059. Pendiente validación manual en Android/iOS de navegación, reloj y cambio de almacén.

### 2026-10-26 — Corregir confusión de almacenes y Preparación (v0.3.29)
- Fotos recibidas: Ferrol seleccionado en Preparación y Verificación; comprobación SQL confirma 14 cargas de A Coruña y ninguna de Ferrol. No se perdió la base de datos.
- Ambas pantallas muestran el almacén activo, distinguen un almacén vacío de una búsqueda sin coincidencias y reinician filtros antiguos al reabrir.
- El texto de Preparación indica el inicio automático del reloj al seleccionar una carga publicada; Consulta sigue sin mutaciones.
- Actualización PWA 0.3.29, caché v060, pruebas y continuidad en el mismo commit. Sin modificaciones de Supabase ni INVENTA.


## 2026-10-26 — Identidad comercial VISURA PREPARA (propuesta en rama independiente)

- La marca matriz definida por el usuario es VISURA. KONTROLA pasa a denominarse comercialmente **VISURA PREPARA**; INVENTA pasa a **VISURA INVENTA**. Los nombres internos de código, RPC, base de datos, repositorio y URL permanecen intactos.
- Esta rama cambia exclusivamente textos e identidad vectorial provisional de interfaz, favicon/manifest y versión de caché PWA; conserva las ilustraciones 3D propias de las funciones y todas las pantallas operativas. No modifica Supabase ni Business Central ni MOVENTA.
- **Pendiente de integración de activos oficiales**: el usuario facilitó `VISURA_Identidad_3D(1).zip` con imágenes tridimensionales definitivas de VISURA MATRIZ, INVENTA y PREPARA. Las imágenes binarias aprobadas no están incorporadas a este commit; no presentar la migración visual como terminada hasta copiarlas, referenciarlas y verificar formato PWA.
- Verificación ejecutada antes de commit: comprobaciones de cadenas y preservación de rutas técnicas; pendiente CI completa y revisión móvil. Este avance no autoriza fusionar ni desplegar.
- Próximo paso: incorporar PNG/WebP aprobados (uno exclusivo por producto), comprobar instalación/actualización PWA y revisión en iPhone/Android/Windows.

- Corrección de coherencia: v0.3.30 sincronizada entre package/lock/config/interfaz y test de navegación; caché independiente `kontrola-integral-visura-v061` para actualizar PWA. CI de PR pendiente tras el commit.

- Prueba adicional: referencias regex con puntos escapados en `tests/navigation.test.mjs` también sincronizadas con 0.3.30; queda pendiente confirmación de CI de GitHub.


### 2026-10-26 — Recursos 3D aprobados incorporados a la rama VISURA PREPARA
- Incorporada **la imagen exclusiva VISURA PREPARA**, derivada del paquete visual aprobado por el usuario, en `assets/brand/visura-prepara-3d.webp` (768 px). Aparece en la pantalla de acceso sin alterar botones ni funcionalidad.
- Iconos PNG 192/512 integrados y enlazados al manifest; iPhone usa apple-touch-icon PNG. La imagen de VISURA MATRIZ se conserva por separado en `assets/brand/visura-matriz-3d.webp` como recurso reservado: **no se muestra ni comparte imagen principal con PREPARA**.
- Caché actualizado a `kontrola-integral-visura-v062` para asegurar disponibilidad de los nuevos archivos en PWA. Continúan intactos los módulos de operario, administración, Supabase y BC.
- Pendientes: confirmar CI de este commit, instalación/actualización iPhone y Android, validación visual real. No fusionado ni desplegado.


### 2026-10-26 — Menú oficial VISURA PREPARA, PR #29 (parcial, NO desplegar)
- Rama `feature/visura-prepara-menu-oficial-20261026`, basada en `branding/visura-prepara-20261026`. PR borrador #29 sin fusionar.
- Modificados **solo textos visibles** de dos tarjetas: `openReview` pasa a «Control de Cargas» (mantiene verificación física); `openCargas` pasa a «Operaciones» (mantiene menú completo). `openPreparation` y `openAdmin` no cambian.
- Añadidas pruebas estáticas `tests/visura-menu.test.mjs` de IDs, títulos, imágenes de respaldo y precarga existente; pendiente confirmar ejecución en CI. No se han modificado los controladores de navegación.
- **Pendiente**: subir al repositorio los 4 WEBP aprobados y 4 originales del ZIP, sustituir las cuatro rutas de imagen, actualizar caché PWA y pruebas para los recursos definitivos, capturas reales y validación en dispositivos. No declarar completado. Los WEBP antiguos siguen visibles hasta integrar los oficiales.
- Sin cambios en Supabase, Business Central, roles, usuarios o datos. Los commits parciales de etiquetas/pruebas se han hecho por separado; esta actualización de continuidad documenta el conjunto. En el commit final de integración se debe incluir también esta ficha.


### 2026-10-26 — Directiva maestra y continuación autónoma
- Registrada la orden del propietario en `docs/DIRECTIVA_DESARROLLO.md`: desarrollo autónomo dentro de límites de seguridad, sin Cursor, sin reiniciar, sin pedir permiso entre fases, sin merges/despliegues/borrados no autorizados.
- Test `tests/visura-menu.test.mjs` reforzado para verificar existencia de recursos y precarga PWA; ejecución CI aún no verificada. La PR #29 sigue en borrador.
- Estado de la integración visual: títulos y IDs conservados en el código; WEBP oficiales aún no subidos. No cambiar rutas antes de incorporar los recursos.
- Último commit de documentación de directiva anterior a esta actualización: `37fc7b2752a7eabc6511f77ddf2e5a6310a9dcc8`. Reversión: cerrar PR #29 sin fusionar; ninguna versión instalada ha sido modificada.


### 2026-10-26 — Comprobación del cableado de navegación (PR #29)
- Revisado `src/app.mjs` en la rama: `openPreparation` ejecuta `openLoadsMenu()`, `openReview` ejecuta `openReviewMenu()`, `openCargas` muestra `cargasMenuView` y `openAdmin` ejecuta `openAdminMenu("homeView")`. No se cambió ninguno de esos controladores.
- Ampliada la prueba `tests/visura-menu.test.mjs` para detectar cambios involuntarios en esos cuatro manejadores. **Pendiente ejecución de la prueba y CI**; lectura del código no equivale a prueba funcional.
- Se confirmó que el ZIP de imágenes oficial está disponible localmente y contiene los cuatro WEBP y originales. El bloqueo es transferir binarios del contenedor local al conector GitHub, que no comparte acceso a archivos; no hay acceso Git de red desde el contenedor. No sustituir rutas ni precarga hasta resolverlo.
- Último commit de prueba antes de esta nota: `10187dcc4be816e3b874b285932ecfeffea16129`. Reversión: descartar PR #29 sin fusionar.


### 2026-10-26 — Validación adicional y sincronización de ficha de menú
- Se evaluaron directamente sobre el contenido de `src/app.mjs` los cuatro patrones de controladores de navegación que usa el test de menú; los cuatro coincidieron. Esta comprobación de patrones **no equivale a ejecutar** `npm test` ni a una prueba de navegación real.
- Corregida la ficha `docs/VISURA_PREPARA_MENU_OFICIAL_PENDIENTE.md` para reflejar que los títulos visibles ya están implementados; no repetir trabajo.
- Pendientes sin cambio: subida de ocho imágenes binarias, actualización de cuatro rutas y caché PWA, ejecución CI, capturas y validación real en dispositivos. Último commit anterior a esta entrada: `ba11aa144583f291614fa5683cef121d97d9cadc`. PR #29 en borrador, sin fusionar.


### 2026-10-26 — CI específica para menú oficial (sin despliegue)
- Se detectó que el workflow general `.github/workflows/ci.yml` no incluye ni la rama `feature/visura-prepara-menu-oficial-20261026` ni PR con base `branding/visura-prepara-20261026`; por eso no había ejecuciones asociadas a los commits de la PR #29.
- Creado `.github/workflows/visura-menu-ci.yml`, activado por push a la rama aislada y PR hacia la rama de branding, con permisos mínimos de lectura. Comprueba sintaxis de `src/app.mjs`, sintaxis de la prueba y ejecuta `node --test tests/visura-menu.test.mjs`. **No contiene pasos de publicación ni cambios de datos.**
- Commit del workflow: `7c6e79bb81253783a56f89f94261b02260f3f5d1`. A la hora de comprobar, la API todavía devolvía cero ejecuciones asociadas al commit; no declarar pruebas aprobadas.
- Pendiente: observar CI, corregir fallos, incorporar recursos oficiales binarios y validar en dispositivo. Reversión: no fusionar PR #29.


### 2026-10-26 — CI menú verificada
- GitHub Actions confirmó **success** en la ejecución `40254280063` (número 4), commit `aeea32a2ae545170b8b6d706fa99e4cd01be0ad3`, job `menu` completado satisfactoriamente, incluido paso «Verificar sintaxis y menu sin despliegue».
- La prueba comprueba tarjetas y recursos de respaldo actuales; **no verifica las imágenes oficiales todavía ausentes**, ni navegación real en dispositivos, ni el conjunto completo de pruebas de integración.
- Enlace de ejecución: https://github.com/josegude-ux/KONTROLA/actions/runs/40254280063
- Pendientes: transferencia segura de binarios oficiales, cambio de rutas y caché PWA, actualización de pruebas para nombres definitivos, CI final, revisión visual en dispositivos y fusión únicamente tras autorización. Reversión: PR #29 sigue aislada.


### 2026-10-26 — Ampliación de regresión en CI de PR #29
- El workflow aislado ahora ejecuta `node --test tests/*.test.mjs` en lugar de solo el test de menú; conserva `node --check src/app.mjs` y `node --check tests/visura-menu.test.mjs`. No ejecuta tests de integración PostgreSQL/Supabase y no despliega.
- Commit de ampliación: `0b343ba6476d9ff6986f8c3194a8746d61ebdc58`. La ejecución previa `40254280063` solo cubría el test de menú; **pendiente comprobar el resultado del nuevo workflow ampliado**.


### 2026-10-26 — Fallo de suite completa diagnosticado y corregido en CI
- La ejecución `40254682111` del workflow ampliado **falló**: 192 pruebas, 191 correctas, una fallida por `ERR_MODULE_NOT_FOUND: Cannot find package 'pdf-lib'` en `tests/pdf-real.test.mjs`. Las seis comprobaciones nuevas del menú pasaron.
- Causa: al ampliar la suite se omitió instalar dependencias; el workflow aislado solo configuraba Node. Se añadió `npm ci` antes de ejecutar pruebas, sin tocar lógica de la aplicación.
- Commit de corrección `632879bedbcb3c525a445161a2bcc034f61b752e`. **Pendiente comprobar nueva ejecución**; no declarar superada la suite hasta confirmarlo.


### 2026-10-26 — Suite unitaria completa superada (PR #29)
- GitHub Actions `40255277404` (ejecución #14) **success** para commit `ddf277c350d870b624787c33212965fca7808968`; job `menu`, instalación `npm ci` y paso de sintaxis/pruebas completados correctamente.
- Log revisado: **193 pruebas, 193 aprobadas, 0 fallidas, 0 omitidas**. Enlace: https://github.com/josegude-ux/KONTROLA/actions/runs/40255277404
- Alcance: suite Node de `tests/*.test.mjs` con dependencias instaladas; **no incluye integración PostgreSQL/Supabase**, recursos oficiales aún pendientes ni validación manual iPhone/Android/Windows.
- Reversión sin riesgo: no fusionar PR #29. La rama y caché de producción no se han modificado.


### 2026-10-26 — Comando de verificación estándar en CI
- El workflow de la rama aislada ahora usa `npm run check` (sintaxis de todos los `src/*.mjs` y suite completa `tests/*.test.mjs`), además de verificar la sintaxis del test específico. Sustituye comprobaciones parciales por el comando oficial del proyecto.
- Commit del cambio `3eab3dbcc3ac339dd0aa99965efea5261dc009f0`. La suite previa de 193 pruebas está aprobada; **la nueva ejecución de `npm run check` aún requiere confirmación**.


### 2026-10-26 — Endurecimiento de pruebas de menú
- GitHub Actions `40257146159` confirmó `npm run check` **success**: 193 pruebas aprobadas, cero fallidas, sintaxis de módulos superada. https://github.com/josegude-ux/KONTROLA/actions/runs/40257146159
- Se añadieron tres regresiones en `tests/visura-menu.test.mjs`: administración oculta por defecto, cuatro imágenes WEBP distintas y precarga offline explícita de las cuatro imágenes en `sw.js`.
- Commit funcional `3274d135754aef43b611e5bcc2b2a9cfc30339c8`. **Pendiente verificar CI tras añadir las tres pruebas.** No se han sustituido imágenes ni cambiado roles o datos.


### 2026-10-26 - CI de regresion de menu confirmada
- Ejecucion GitHub Actions 40257289902 (#26), commit 0a069a5fd3411539dfed7bc0ed8fbd1fb1928d2a: SUCCESS.
- Log verificado: 196 pruebas aprobadas, cero fallidas, cero omitidas. Paso de sintaxis y regresion completo.
- Se corrigieron dos patrones regex defectuosos en los tests nuevos; no hubo cambios funcionales de aplicacion en ese commit.
- Permanecen pendientes la incorporacion de las cuatro imagenes oficiales, pruebas visuales en dispositivos y pruebas de integracion de base de datos. No fusionar ni desplegar sin autorizacion.


### 2026-10-26 - Nuevas regresiones de accesibilidad
- Se añadieron dos tests: las cuatro tarjetas son botones de tipo button (sin submit accidental), y las ilustraciones decorativas permanecen ocultas a lectores de pantalla con alt vacio.
- Commit 7f7db9f59ea9c746c1fa7e1adfab4b262f73e9f0. Requiere nuevo resultado CI; la ejecucion #26 valida los 196 tests anteriores, no estos dos adicionales.


### 2026-10-26 - Integracion visual empaquetada y verificada localmente
- CI run 40257410504, commit f0e11dfeef4fc5759428a63a31512a34c15ecff6: 198/198 pruebas aprobadas, 0 fallidas.
- Paquete local VISURA_PREPARA_INTEGRACION_MENU_LISTA.zip verificado: cuatro WEBP oficiales, cuatro originales y script aplicar_menu_visura_prepara.py.
- Script probado contra un checkout de prueba con cuatro tarjetas, sw.js y tests: termino correctamente y reemplazo referencias, cache v062 a v063 y copio recursos. No equivale a ejecutar la suite completa sobre el repositorio real.
- PENDIENTE: transferir binarios a la rama de GitHub y ejecutar pruebas y revision visual sobre el resultado real. No se han subido los recursos ni fusionado PR.


### 2026-10-26 - Integrador oficial versionado en rama de trabajo
- Commit 898754396099fd3613e97a9824005318fa47aa91: nuevo scripts/integrar_menu_oficial.py. Lee el ZIP oficial local, valida cabeceras WEBP y cuatro tarjetas, conserva los controladores y sustituye solo imagenes, precarga y version de cache v063. Incluye originales sin tocar imagenes anteriores ni base de datos.
- Commit a9fdbd40b8720c3fbd24ea113e91407066cf9c40: el CI verifica sintaxis del integrador Python ademas de npm run check.
- La transferencia de binarios desde el ZIP local a GitHub aun no se ha realizado. El script requiere el ZIP en el equipo donde se ejecute y no hace commits ni despliegues. Pendiente CI de estos cambios.


### 2026-10-26 - CI #42 y validacion de originales
- GitHub Actions run 40257649349: SUCCESS, 198 pruebas aprobadas, cero fallidas, integrador Python sin errores de sintaxis.
- El integrador ahora exige exactamente cuatro imagenes originales y formatos JPEG/PNG antes de modificar archivos (commit 9a2b7dd0a753815a1d682840c0ba833110216346).
- Las imagenes oficiales siguen pendientes de transferencia a la rama. Ningun despliegue ni merge realizado.


### 2026-10-26 - Pruebas aisladas del ZIP superadas
- Ejecucion GitHub Actions #52 (run 40258056434): paso de pruebas completado correctamente. 3 pruebas Python de integracion ZIP (correcta, idempotencia, rechazo de originales incompletos o WEBP corruptos) y 198 pruebas Node: 201 comprobaciones, 0 fallidas.
- El integrador y los tests estan versionados en la rama de PR #29. Los archivos binarios oficiales todavia NO estan incorporados a GitHub; la comprobacion de la interfaz real queda pendiente.
- No se ha fusionado ni desplegado.


### 2026-10-26 - Integracion oficial del menu confirmada en rama de desarrollo
- GitHub Actions run 40259310736 (#79) finalizo SUCCESS. Logs confirman 198 pruebas Node aprobadas, cero fallidas y paso de guardado de recursos completado.
- Verificacion directa de GitHub API: existen los cuatro WEBP (preparacion 155418 bytes, control-cargas 150310, operaciones 146572, administracion 159802) y las cuatro imagenes originales en assets/home/originales/.
- Verificacion directa de index.html y sw.js: las cuatro tarjetas referencian sus WEBP oficiales y las cuatro estan en precarga PWA. Cache actual kontrola-integral-visura-v063.
- Estado: integracion visual en rama de desarrollo verificada y pruebas automatizadas superadas. No se ha fusionado ni desplegado. Pendiente revision visual real en iPhone/Android/Windows y revisar destino/estado de PR antes de preparar version candidata.
- Esta entrada sustituye las notas anteriores que decian que los binarios seguian pendientes: esos datos quedaron desactualizados antes de la ejecucion #79.


### 2026-10-26 - Revalidacion posterior a la actualizacion de PR
- GitHub Actions run 40259434611 (#81) SUCCESS en el HEAD dca81657ae921a7a1588692e6d3271a8c081f894. Los siete pasos principales, incluida integracion, regresion y guardado, terminaron correctamente.
- `npm run check`: 198 pruebas aprobadas, 0 fallidas.
- PR #29 sigue abierta en borrador; titulo y descripcion actualizados para reflejar el estado real y los pendientes.
- Revision de controladores: `openPreparation` -> `openLoadsMenu()`, `openReview` -> `openReviewMenu()`, `openCargas` -> `switchView("cargasMenuView")`, `openAdmin` -> `openAdminMenu("homeView")`; la tarjeta de Administracion sigue oculta por defecto hasta validar rol, como exige la prueba existente.
- Pendiente externo: capturas visuales reales y prueba manual de interaccion en iPhone, Android y Windows. No se han hecho merge ni despliegue.


### 2026-10-26 - Checklist de aceptación visual multidispositivo
- Añadido `docs/REVISION_VISUAL_MENU.md` (commit d1def38a4c57916a757235591d1a49ac8eb5df5b) con comprobaciones manuales para imágenes, acciones, visibilidad por rol, PWA sin conexión y dispositivos iPhone/Android/Windows.
- No se ha afirmado que la validación visual esté realizada: requiere probar la app en dispositivos reales y registrar capturas/evidencias.
- No merge ni despliegue.


### 2026-10-26 - Pruebas de integridad de imagenes oficiales
- Commit 1f25ac2477f09e12c32c90ab0d88b38bbec4ba80: añadidas dos pruebas automatizadas para verificar cabeceras RIFF/WEBP y tamaño razonable de las cuatro imágenes referenciadas, además de exigir la versión de caché PWA v063.
- La ejecución de GitHub Actions para este commit todavía no aparece; no se declara superada esta ampliación hasta disponer del resultado.
- La validación visual manual en dispositivos reales sigue pendiente. Sin merge ni despliegue.


### 2026-10-26 - Añadida prueba visual automatizada en Chromium
- Se añadió `tests/visual-menu.spec.mjs` y un paso CI para probar el menú en Chromium con viewport de escritorio (1440x1000) y móvil (390x844), verificar visibilidad de las tarjetas operativas, carga real de las imágenes, ausencia de desbordamiento horizontal y guardar capturas como artefacto de Actions.
- La prueba de navegador es complementaria a los 200 tests Node; no equivale a una prueba en iPhone/Android físicos.
- Últimos cambios CI/tests: 4318f36, 6e1b1ea, 5395288. Pendiente resultado de Actions antes de afirmar que la prueba visual automatizada pasa.
- No merge ni despliegue.


### Correccion del smoke visual Chromium
- Ejecuciones #100/#101 detectaron que la vista del menú permanece oculta sin una sesión autenticada, como corresponde al control de acceso. La prueba visual no debe iniciar sesión ni llamar a Supabase; se ajustó para mostrar la vista solo en el DOM del navegador de prueba, sin modificar backend ni saltarse autenticación en la aplicación real.
- Commit de la corrección: 52d79bc7d13e13c6adf81875d69b8ea88e9261dc. Pendiente CI.


### 2026-10-26 - Correccion del smoke visual Playwright
- Las ejecuciones #105-#107 fallaron porque `tests/visual-menu.spec.mjs` no llegaba a mostrar `#homeView`; la correccion anterior se habia documentado pero no se habia aplicado realmente al archivo de prueba.
- Aplicada la correccion en una rama nueva por las reglas de proteccion de GitHub: `fix/visura-menu-playwright-auth-20261026`, commit 65947fef90012ddcd46cc8b8b9da3ca2b66f19c1.
- La prueba quita el login y muestra el shell/home exclusivamente dentro del DOM del navegador de test; no autentica contra Supabase ni cambia la aplicacion de produccion.
- Pendiente ejecutar CI en PR; no merge ni despliegue.


### Ajuste de CI para PR #36
- Se detectó que la PR #36 no disparaba Actions: el workflow solo aceptaba PR con base `branding/visura-prepara-20261026`, y además forzaba checkout de la rama principal de feature, ignorando el head de la PR. Se corrigió el destino del trigger para `feature/visura-prepara-menu-oficial-20261026`, se dejó checkout del commit de PR predeterminado y se eliminó el paso que hacía push automático desde el workflow.
- Commit: 4f14275bc0f30684ecef2285495407b1b605e5a2. Pendiente CI de PR #36.


### 2026-10-26 - Smoke visual Chromium superado
- GitHub Actions #109, run 40260656625, commit `fc359a8ce6593699258a2e2aebd540220126ceaf`: SUCCESS. Los pasos de regresión y `Prueba visual Chromium en escritorio y móvil` terminaron correctamente.
- La ejecución #108 también terminó SUCCESS, pero no había artefactos de capturas porque el paso de subida se había retirado al corregir el YAML. Se ha añadido de nuevo la publicación de `artifacts/*.png` con retención de 7 días (commit `ea300efb06360a7a4b3e5982543af287790b1f2c`); falta confirmar las capturas en la siguiente ejecución.
- Esta comprobación se ejecuta en Chromium emulado con viewports de 1440x1000 y 390x844; no sustituye validación física en iPhone/Android.
- PR #36 permanece abierta y en borrador. No merge ni despliegue.


### 2026-10-26 — Revisión de capturas de la ejecución #112
- La ejecución #112 terminó en SUCCESS y produjo el artefacto `visura-prepara-menu-visual` (ID 12624117728).
- Capturas revisadas: escritorio 1440×1184 y móvil 390×1134. La corrección CSS elimina el solapamiento visual observado en la ejecución #110: el texto queda en una columna izquierda y las ilustraciones en una zona separada a la derecha.
- La regresión y el smoke visual de Chromium pasan. Administración no se muestra sin rol en esta vista de prueba, conforme al estado inicial de la tarjeta.
- La prueba usa viewports emulados; siguen pendientes las pruebas manuales en iPhone, Android y Windows físicos, así como la validación de navegación de cada acción en una sesión de prueba real.
- Sin merge ni despliegue. Rama activa: `fix/visura-menu-playwright-auth-20261026`.

- Añadida además una aserción geométrica a `tests/visual-menu.spec.mjs` para fallar si el área de texto se extiende sobre el área de la ilustración en cualquiera de los dos viewports (commit `b6526c323e7ce3181db1544576602592e9b120a7`). Pendiente resultado de CI para esta nueva aserción.

- La ejecución #114 detectó un falso positivo de la aserción geométrica en escritorio: la estructura de columnas de escritorio permite cajas DOM que se solapan geométricamente aunque la captura no muestre solapamiento visible. Se limitó esa aserción específica al layout móvil, donde se había observado el defecto real. Commit `cc49100a3abe5570df226b5e9ff1deceb5575b0d`; pendiente CI.


### 2026-10-26 — Preparación de revisión física con la base de datos actual
- El propietario ha indicado usar la base de datos Supabase actual para la revisión física; no crear una base paralela ni cambiar la conexión configurada.
- Añadido `docs/PRUEBA_FISICA_BASE_ACTUAL.md` (commit `e25b945343607fafa0399f90725c983001b065e5`) con el protocolo para iPhone, Android y Windows, límites para evitar operaciones destructivas y evidencias a registrar.
- CI más reciente #118 (`1867f8d47f1d30bff49b63ee3ba7d93f13d898ce`) SUCCESS: regresión, Chromium escritorio/móvil y subida de capturas completadas. Artefacto disponible en Actions.
- Bloqueo para probar físicamente la rama: `pages.yml` despliega al mismo GitHub Pages público; ejecutar ese workflow con la rama de corrección podría sustituir la app publicada. No se ha desplegado. Hace falta un alojamiento/URL de preview aislada o un método temporal seguro.
- No se han hecho cambios ni escrituras en Supabase durante esta preparación; sin merge ni despliegue.


### 2026-10-26 — Estrategia de validación acordada con el propietario
- El propietario prefiere actualizar la aplicación ya instalada y no mantener una segunda PWA de prueba.
- Mantener la app publicada actual intacta mientras se completan las validaciones automatizadas y se prepara un paquete de actualización reversible. No crear una PWA paralela como requisito del flujo.
- Antes de publicar la actualización en la misma URL, verificar que se conserva el proyecto Supabase configurado, que no hay migraciones ni operaciones destructivas y que el service worker/cache versiona los recursos correctamente. Mantener disponible el commit de la versión actual para revertir el código si fuera necesario.
- La publicación definitiva sigue requiriendo autorización expresa según la directiva permanente; la preferencia por actualizar la misma aplicación no autoriza por sí sola a desplegar producción.


### 2026-10-26 — Auditoría previa a actualizar la PWA instalada
- Configuración verificada en rama: `src/config.mjs` apunta al proyecto Supabase actual de KONTROLA (`oevetnszmfxeukcncwji`), con clave publicable, bucket `kontrola-pdfs` y versión `0.3.30`. No se cambió la configuración.
- `sw.js` usa caché `kontrola-integral-visura-v063` y `manifest.webmanifest` conserva `start_url: ./`, `display: standalone` y marca VISURA PREPARA. La actualización sobre la misma URL conserva la identidad de la PWA instalada, sujeto al comportamiento del navegador.
- La configuración declara expresamente que INVENTA usa otro backend independiente: NO afirmar que ambas aplicaciones ya comparten base Supabase.
- CI #120 SUCCESS. CI #121 estaba en curso al realizar esta auditoría.
- Antes del despliegue definitivo: revisar que el workflow Pages use la rama candidata, obtener SHA de la versión publicada para reversión, verificar ausencia de migraciones/destrucción y pedir aprobación explícita de publicación.


### 2026-10-26 — Regresiones automáticas para actualización sobre la PWA instalada
- Añadido `tests/pwa-update-safety.test.mjs` (commit `0395a584f0cc0d1ee130bb4771096e322e253d22`), integrado automáticamente en `npm run check` por el patrón `tests/*.test.mjs`.
- Pruebas nuevas: mantener el proyecto Supabase y bucket actuales; rechazar claves secretas en configuración pública; conservar identidad `start_url` y `display` de la PWA; precarga de cuatro imágenes; coherencia entre `package.json`, `version.json` y `APP_VERSION`.
- Estas pruebas no hacen peticiones a Supabase ni modifican datos. Pendiente confirmar resultado del CI del commit.


### 2026-10-26 — CI #125 verde; preparación de actualización instalada
- Ejecución #125, run `40261784658`, commit `c3f3ddc7f80d0c4b8716ab31def5f4c2cecdccdf`: SUCCESS. Pasaron regresión completa, prueba visual Chromium escritorio/móvil y publicación de capturas.
- La prueba nueva de seguridad de PWA ya verifica la clave publicable real, sin falsos positivos por comentarios.
- Rama de despliegue actual configurada en `pages.yml`: `cursor/verificacion-fisica-cargas-8ba0`, SHA `980fd9df854ce6accc59f569657661601f8c096e` al consultar GitHub. El SHA de la rama no prueba por sí solo cuál es el despliegue activo; verificarlo antes de publicar.
- La actualización de la misma PWA requiere una publicación deliberada y controlada sobre la URL actual. No se ha lanzado `pages.yml`, ni merge, ni cambios de Supabase. Próximo control: establecer SHA del despliegue publicado, estrategia de reversión y autorización explícita de despliegue.


### 2026-10-26 — Referencia de reversión identificada
- GitHub Actions `Publicar KONTROLA de pruebas (GitHub Pages)` run `40244107243` (25/10/2026) terminó SUCCESS en build y deploy, con commit `980fd9df854ce6accc59f569657661601f8c096e` de rama `cursor/verificacion-fisica-cargas-8ba0`.
- Este commit es una referencia verificada de una publicación exitosa, no una prueba independiente de que el navegador de cada dispositivo siga sirviendo esa versión en este instante.
- CI candidato #126, commit `c7bc7e82b89d9fd1ad0d39a9e9a5a7adc33e99cc`, SUCCESS. No se ha ejecutado publicación desde rama candidata.
- Plan de reversión: conservar el SHA anterior, comprobar que el código puede volver a desplegarse mediante el workflow existente, y validar versión/actualización de caché en dispositivos tras una publicación autorizada. Revertir código no revierte automáticamente cambios de datos, por lo que no introducir migraciones en esta actualización visual.


### 2026-10-26 — Versión candidata de actualización sobre instalación existente
- Se ha preparado la candidata `0.3.31` en `src/config.mjs`, `package.json`, `version.json` e `index.html` para que el botón «Buscar actualizaciones» distinga la candidata de `0.3.30`.
- Se ha incrementado la caché de `sw.js` de `v063` a `v064` para evitar mezclar imágenes/recursos de la versión anterior; se ha ajustado la prueba correspondiente en `tests/visura-menu.test.mjs`.
- La URL y clave publicable de Supabase, el bucket y las RPC permanecen sin cambios; no hay migraciones ni operaciones sobre datos.
- Estos cambios son solo de rama candidata: no desplegar hasta aprobar expresamente la actualización de la misma PWA. Confirmar CI verde del HEAD final antes de publicar.


### 2026-10-26 — Prueba visual sin espera de red externa
- La ejecución CI #131 superó las regresiones pero permaneció largo tiempo en la etapa visual. Se ha sustituido `waitUntil: networkidle` por `domcontentloaded` en `tests/visual-menu.spec.mjs`; la prueba ya verifica expresamente que cada imagen esté cargada y tenga ancho natural positivo, por lo que no necesita esperar a que queden inactivas todas las conexiones de la aplicación.
- Añadido `timeout-minutes: 20` al job visual para evitar ejecuciones indefinidas.
- Cambio limitado a pruebas/CI, sin alterar comportamiento de producción ni Supabase. Confirmar CI de la rama tras estos commits.

- CI #134: las regresiones pasaron y la prueba móvil pasó; la prueba visual de escritorio falló porque `#openPreparation` quedó oculto tras mostrar el menú, compatible con una redirección asíncrona de autenticación. Se ha aislado `src/app.mjs` solo en el test visual (Playwright `page.route`), manteniendo DOM, CSS e imágenes reales, para que la verificación de maquetación no dependa del estado de sesión. Pendiente validar en CI. No afecta al código desplegable.


### 2026-10-26 — Tarjetas de Preparación: desglose de bultos y matrícula (rama de trabajo)
- Solicitud recibida a partir de una captura de la pantalla «Preparación de cargas»: el valor mostrado como «Bultos» debe ser el **desglose calculado**, no el total simple del documento; destacar visualmente la matrícula del camión.
- Rama `feature/visura-prepara-desglose-bultos-matricula-20261026`, creada desde la versión publicada `abd86aaf9db700494a4be8bcb54a8cf21fc0738d`. **No desplegar ni integrar a producción sin revisión y validación.**
- `src/report.mjs` exporta `desglosarBultos(productos)`, reutilizada por el informe de totales por pasillo y la tarjeta; suma solo cantidades positivas y finitas **por unidad**, sin añadir cajas a botellas. La tarjeta lee `r.productos` del panel de cargas ya consultado; no añade llamadas ni cambios en Supabase.
- Si no existen líneas válidas, se muestra «Sin desglose disponible», sin reutilizar `r.bultos` o inventar totales. La matrícula destaca como placa tipográfica en `#loadsList`; la modificación de estilos queda acotada a la vista de preparación.
- Incluidas pruebas unitarias y comprobaciones de integración de UI. Pendiente confirmar CI sobre PR y aceptación visual en dispositivo, antes de considerar actualización de versión/caché y publicación.

- Validación: en CI de PR #38, sintaxis, regresión JS y dependencias pasan; el test SQL `tests/integration/workflow.sql` fallaba también en la rama publicada, porque esperaba cierres en la fecha fija `2026-10-25` pero `kontrola_resumen_zona` cuenta cierres por `cerrada_en::date` (fecha efectiva de ejecución). Se sustituyeron **solo** las dos fechas del test por `current_date`, conservando intactas las migraciones SQL y la lógica de cierre. Pendiente verificar CI completo tras la corrección.

- CI PR #38: ejecuciones #438 y #439 completas **SUCCESS** después de corregir la fecha fija de las pruebas SQL; el producto no ha cambiado su lógica de cierre. Se prepara candidata **0.3.32** actualizando conjuntamente `src/config.mjs`, `package.json`, `package-lock.json`, `index.html`, `version.json`, `sw.js` (caché `kontrola-integral-visura-v065`) y expectativas de pruebas. Solo rama de desarrollo: no modificar rama publicada, no desplegar Pages ni alterar Supabase. Pendiente confirmar nueva CI de candidata y revisión en móvil.


### 2026-10-26 — Total de bultos y zona de palés en tarjetas de preparación
- Petición: mostrar el **número total de bultos encima del peso**, mismo peso y tamaño tipográfico, conservando el desglose a la izquierda. Mostrar **palés necesarios para la carga junto a la matrícula**.
- Rama `feature/visura-prepara-total-bultos-palets-20261026` creada desde la rama publicada, commit `f158776528026cc1531d02697ccb3410589453b4`. Sin despliegue ni cambios en Supabase.
- `src/report.mjs` incorpora `totalBultosDelDesglose`: suma cantidades positivas ya totalizadas por unidad, o devuelve `null` si no hay datos; evita confundir ausencia con cero. `src/app.mjs` muestra `N bultos` encima de `N kg`, con estilo de 16px/800 en escritorio y 15px/800 en móvil, sin modificar la lógica de preparación.
- Zona visual de palés adyacente a matrícula en tarjetas de preparación. Se muestra un número únicamente cuando el panel aporte un campo explícito, entero y no negativo `palets_para_carga`; en otro caso muestra «—». **No convertir `palletsLarge`/`palletsSmall` del PDF (huecos del camión) en palés necesarios**: esa fuente representa capacidad, no unidades de palés realmente requeridas.
- **Pendiente indispensable**: confirmar con el usuario si desea huecos para palés del camión o palés realmente necesarios; la versión actual no expone un campo `palets_para_carga` en el RPC, por lo que no debe anunciarse como completado el dato numérico. No publicar hasta definir su fuente y validación.
- Añadidas pruebas del total, la ausencia de datos, el posicionamiento visual y la prohibición de derivar palés desde huecos del camión. Pendiente CI de PR.


### 2026-10-26 — Observaciones de cabecera y huecos del camión (candidata 0.3.33)
- Petición confirmada: los palés de la tarjeta son **huecos del camión**, NO palés ya preparados. Mostrar G (grandes) y P (pequeños) junto a matrícula. Admitir un total simple **solo si el campo Huecos plts. camión del PDF trae ese número explícito**. Nunca inferir pequeños si solo consta 8G.
- Leer **Observaciones** exclusivamente de la cabecera del PDF, con textos fragmentados o en líneas consecutivas; cortar al encontrar otros campos y no capturar descripciones de mercancía. Mostrar «LPxx-xxxxx - observación» mediante `textContent` (sin HTML dinámico). Si no hay observaciones, mostrar solo código.
- `src/core.mjs`: lectura de Observaciones y preferencia por el campo explícito «Huecos plts. camión» frente al código del camión. `src/admin.mjs`: persistir `observaciones`, `huecos_palets_grandes`, `huecos_palets_pequenos`, `huecos_palets_total` en `carga_datos`, incluso tras reabrir una revisión. `src/app.mjs`: leer exclusivamente los campos opcionales de la revisión documental **vigente** mediante consulta Supabase bajo RLS por almacén y código; no cambiar RPC ni tablas. En caso de fallo de consulta, mantener las cargas visibles y avisar del dato opcional no disponible.
- **Limitación temporal y de datos previos:** los PDF publicados ANTES de incorporar este lector no guardaron observaciones ni huecos en `carga_datos` y mostrarán «—» o solo código. No modificar revisiones existentes, ni sustituir archivos de cargas iniciadas, ni backfill sin procedimiento seguro y autorización.
- Las pruebas nuevas incluyen casos sintéticos de cabecera, campo de huecos sin clases, prioridad de la etiqueta explícita, ausencia de datos y PDFs realmente generados y procesados por PDF.js. CI de código previa a bump satisfactoria: #455. Pendiente CI de candidata completa y revisión visual en móvil.
- Preparada candidata **0.3.33**, caché PWA `kontrola-integral-visura-v066`, con coherencia en configuración, interfaz, paquete, version.json, service worker y tests. **No se ha fusionado ni publicado**; no cambios en SQL/Supabase. Referencia publicada anterior: `f158776528026cc1531d02697ccb3410589453b4` (0.3.32).


### 2026-10-26 — Recuperación opcional de cabeceras antiguas (sin escritura)
- Captura de Ajustes de la app instalada confirma VISURA PREPARA **0.3.33** en línea. El usuario indica «Sigue» y se abre una mejora segura: recuperar observaciones y huecos de palés desde PDF originales **ya almacenados** de cargas anteriores a 0.3.33, sin modificar ningún registro de Supabase y sin reimportar ni publicar los PDF.
- Rama `feature/visura-prepara-lectura-cabeceras-antiguas-20261026`, basada en producción `550fffe318ad688c2e7fa13870a7473bfa99ebdc`. El usuario sigue usando 0.3.33, no hay despliegue de esta rama.
- Botón **«Leer cabeceras antiguas (máx. 5)»** visible en Preparación y Consulta. Ejecuta una lectura estrictamente voluntaria, secuencial, de hasta cinco PDF para los registros del almacén autorizado que coincidan con el filtro activo. Las tarjetas existentes mantienen su selección normal, sin botones anidados ni inicio inadvertido de preparación.
- `src/legacy-header.mjs`: candidatos limitados a rutas documentales vinculadas al código LP y a cargas carentes de los metadatos nuevos; valida coincidencia exacta de código y almacén al leer; rechaza cantidades no enteras e inválidas. La descarga usa `client.storage.from(PDF_BUCKET).download` con permisos Supabase (RLS), seguida de lectura local con `parsePdfFile`. Nunca ejecuta escrituras, RPC de edición, cambios de revisión ni desplazamientos de cronómetro.
- Los valores se muestran solo en la memoria del dispositivo actual; caché temporal en memoria mientras dura la sesión, borrada al cerrar sesión. El mecanismo respeta cambios de usuario/almacén y cancela resultados de cargas si cambia el ciclo de lectura. Fallos individuales no ocultan las cargas, se informa del número de procesados y errores. No descargar masivamente: máximo cinco por clic.
- El helper nuevo se añade al precache PWA. Pruebas de selección limitada, rutas válidas, filtrado, pertenencia a almacén, integridad, ausencia de escrituras y no interferencia con la preparación. Pendiente CI y aceptación visual; **no se ha modificado Supabase, su esquema ni sus datos**.

- Candidata **0.3.34**: versión sincronizada en paquete, app, interfaz, version.json y caché PWA `kontrola-integral-visura-v067`; el helper `src/legacy-header.mjs` queda precargado también sin conexión. PR #40 en borrador. La primera prueba CI falló por sintaxis de un test recién añadido, ya corregida; ejecución posterior #468 en verde. Pendiente validación completa de la candidata antes de fusionar o publicar.


### 2026-10-26 — Diseño responsivo tras capturas reales de iPhone (candidata 0.3.35)
- Capturas en dispositivo: bultos y peso coinciden con el desglose de mercancía (ejemplo 379 = 12 BARRIL + 131 BOTELLA + 228 CAJA + 7 PACK + 1 UD); la matrícula y los huecos aparecían **apilados** por competir con el peso en la primera fila. Las hojas de preparación con cinco columnas resultaban muy comprimidas en el iPhone.
- Rama `feature/visura-prepara-responsive-cargas-hoja-20261026`, desde producción `57e23ce03521124e36a0a05c24cde7518cee9d96` (0.3.34), sin alterar datos, cálculos, backend, RLS ni tiempos de preparación.
- En `src/app.mjs`, los cuatro elementos de tarjeta `info, summary, vehicle, bundles` son hermanos bajo el botón original. En `styles.css` se ordenan como grid: primera fila código/metadatos + total/peso; segunda fila a **ancho completo** matrícula y huecos en **dos columnas**, tercera fila desglose. Mantener toda la tarjeta como el botón original.
- La hoja `buildPreparationReport` mantiene idénticos tabla semántica, líneas, orden y subtotales; **solo `@media screen` y ancho máximo 700px** la presenta por fichas legibles (referencia + cantidad/unidad, descripción completa y ubicación). La impresión y PDF conservan el formato tabular existente.
- Los huecos «—» en capturas corresponden a cargas antiguas sin metadatos guardados. La opción manual «Leer cabeceras antiguas (máx. 5)» debe verificarse por el usuario; la mejora de diseño no inventa valores ni hace lecturas automáticas.
- Candidata **0.3.35**, caché `kontrola-integral-visura-v068`, misma URL/PWA/bucket Supabase, pruebas adicionales `tests/responsive-preparation.test.mjs`. Pendiente CI/PR y publicación controlada. Punto de recuperación versión 0.3.34: `57e23ce03521124e36a0a05c24cde7518cee9d96`.


### 2026-10-26 — Imprimir/Guardar PDF en iOS 27, candidata 0.3.36 aislada
- Incidencia de usuario en hoja procesada LP26-19519: botón sin respuesta en PWA iPhone; 0.3.35 llamaba a `window.print()` y existe una regresión reportada en iOS 27 standalone.
- Rama `fix/visura-prepara-ios27-pdf-compartir-20261026` aislada desde `7bfbb5e0da26eba63b4763b4a88e15aa3393588a` (última publicación 0.3.35). NO modificar la rama desplegada, no publicar sin consentimiento explícito.
- Se añade `src/print-pdf.mjs`: PDF A4 verdadero generado en memoria, con referencias, cantidades, pasillos, ubicación, cabecera y portada de lotes. La PWA de iOS comparte el archivo como PDF mediante la hoja nativa. Safari/otros navegadores mantienen `window.print()` y la maquetación anterior.
- Diferencia conocida: el PDF generado localmente para iOS tiene formato legible por fichas, NO reproduce píxel a píxel el diseño tabular impreso por Safari. Requiere aceptación real en iPhone, 107 líneas y lote de 20, incluido guardado en Archivos/OneDrive.
- Versión candidata 0.3.36, caché v069, módulo precargado, nuevas pruebas de PDF. El acceso actual a Supabase, los PDF antiguos y los datos no cambian. No borrar, migrar, fusionar ni publicar sin autorización. Verificar CI en la PR.

- CI candidata 0.3.36 PR #45, run `40319026072`: 1 regresión de aserción fija de versión (`navigation.test.mjs` esperaba 0.3.35). Se corrige expectativa de versión/caché y etiqueta visible `appVersion` en un segundo commit; no se ha modificado ningún dato ni rama operativa. Comprobar CI de nueva HEAD antes de considerar validada.


### 2026-10-26 — Casuística de palés ya cargados y capacidad pendiente, 0.3.37 candidata
- La revisión vigente de LP26-19519 (23/10) carece de los tres campos de huecos; dato ausente, no un fallo de posición.
- Preguntar al abrir la carga si el camión lleva cargas anteriores. El operario indica su ocupación y los palés requeridos ahora. El cálculo resta ambas cantidades a la capacidad, diferenciando grandes (G) y pequeños (P) cuando el PDF declara sus formatos. No se inventan equivalencias ni se convierten bultos en palés.
- En una carga nueva publicada la preparación y su reloj se inician solo tras confirmar que el resultado es viable por huecos. El mensaje no certifica peso, estabilidad, distribución, seguridad ni cargas por eje.
- Si faltan metadatos, se intenta descargar en modo solo lectura un PDF autorizado y recuperar su cabecera. Si no contiene huecos, el operario los teclea. Sin capacidad completa no se muestra viabilidad.
- Las cantidades manuales permanecen en memoria de sesión por cuenta/carga/almacén y desaparecen al cerrar sesión. No se persisten ni se comparten entre dispositivos. Persistencia real sería una fase de backend aparte.
- Rama aislada `feat/visura-prepara-pales-previos-viabilidad-20261026` parte de la corrección de impresión PR #45, SHA `c12375bc1a5967dc046216e63da58c8ec8e73345`. Versión candidata 0.3.37 y caché v070. El usuario autorizó publicar tras integrar y comprobar esta función; hacer HEAD y CI y validar despliegue. Sin SQL, cambios en Supabase ni eliminación de datos.

- Primera CI del commit d46c352b detectó una expectativa obsoleta en tests/print-pdf.test.mjs, v069 frente a v070. Corregida en el siguiente commit. No se cambia el módulo PDF.

- Segunda CI run `40321901143` para HEAD `bd3f68799dc3a6b1e66cb9433cb4740f284c900e` terminó SUCCESS (240 pruebas, 0 fallos). Se añade defensa adicional directamente en `startCurrentPreparation` para impedir iniciar por botón de reintento si el formulario ha pasado a estado no viable. Revalidar CI del nuevo commit.

### 2026-10-26 — Hotfix aislado de importación F/C sobre versión operativa 0.3.37 (candidata 0.3.41)
- **Solicitud de usuario:** `F19711.pdf` identifica carga Ferrol `LP26-19711`; `C19711.pdf` identifica carga A Coruña `LP26-19711`. Los números LP serán **únicos en todos los almacenes**. No cambiar clave primaria, tablas, RLS ni Supabase.
- **Problema reproducido:** la versión instalada 0.3.37 rechaza nombres F/C si el propio PDF no trae LP completo; el selector de cargas pendientes se vacía visualmente tras procesar un lote aunque existan registros. Se detectó además que importar PDF queda escondido dentro de Administración.
- **Decisión de integración segura:** la rama `hotfix/visura-prepara-importacion-fc-0-3-41-20261026` deriva **únicamente** de la rama operativa `cursor/verificacion-fisica-cargas-8ba0`, HEAD verificada `e453c6e9cd04b7e92daea54bb95bcc53c2fb5c16`. Porta solo cambios puntuales de #51/#52: nombre de archivo F/C → almacén, LP del PDF o sufijo numérico + año de Fecha carga interna, conflictos bloqueantes, compatibilidad de nombres antiguos, botones solo administración, refresco real del selector de pendientes. No contiene cambios de roles, cronómetros, ajustes de contraseña ni otras funciones de #48/#49.
- **Motivo de versión 0.3.41:** 0.3.38/0.3.39/0.3.40 ya existen como versiones candidatas independientes, sin publicación. No reutilizar números para funcionalidades distintas. Caché `kontrola-integral-visura-v074` y referencias de versión sincronizadas; publicar solo mediante workflow de GitHub Pages tras aprobación.
- **Pruebas:** `tests/filename-convention.test.mjs` valida F, C, ausencia de año, conflicto LP/almacén, compatibilidad; `tests/navigation.test.mjs` cubre atajos con rol administrador y selector tras lote. Los tests sintéticos no sustituyen la prueba con PDF auténtico ni con la sesión real de administración. Verificar CI de HEAD y construir assets antes de integrar.
- **Estado actualizado (26/10/2026):** PR [#53](https://github.com/josegude-ux/KONTROLA/pull/53) **fusionada** mediante squash en rama operativa, commit `9d3ce23d0af723f409b706c71490544d8e673c28`; `version.json` ahora indica **0.3.41**. CI del HEAD `d71cfb2551b764db3906cd97c5b54165b8c4c7fa`, run `40358794116`: **252/252 pruebas, 0 fallos**, migraciones/RLS/concurrencia sobre PostgreSQL temporal correctas; verificación posterior del commit fusionado run `40359163421`: **success**. La publicación de GitHub Pages **no se ha podido comprobar independientemente desde el conector**; no declarar instalada 0.3.41 hasta observarla en la aplicación. No se ha subido ningún PDF, no se ha reservado/importado/reimportado ninguna carga, no se han borrado datos. Las candidatas #48/#49/#51/#52 siguen sin integrarse como ramas completas. Pendiente prueba con PDF F/C auténtico en administración y confirmar el despliegue.

### 2026-10-26 — Versión candidata 0.3.42: separación de almacenes en PDF mixtos
- Captura de incidente: `LP26-19711` importado desde `F19711.pdf`, con estado `revision_requerida`, 26 referencias y bloqueo «El documento contiene varios almacenes ... COR_02_NAR, COR_01_COR». Se comprueba código: ya se filtraban páginas por almacén, **pero** el campo `mixedWarehouse` quedaba activo incluso al seleccionar uno, y reclasificar copiaba `products` y `actualTotal` de la revisión anterior, con peligro de impresión/guardado mezclado.
- Corrección recuperando la lógica existente, **sin reescribir motor de PDF**: `src/core.mjs` marca `mixedWarehouse` bloqueante solo si aún no hay almacén seleccionado, conserva `availableWarehouses` del original, procesa solo las páginas del almacén elegido y avisa del filtrado. Si una misma página contiene ambos almacenes, rechaza con error antes de mezclar mercancía. Si se solicita un almacén ausente también rechaza.
- `src/admin.mjs` incorpora «Reprocesar solo [almacén]» en la revisión pendiente del documento mixto, descarga el original **en modo lectura**, analiza el almacén elegido, rehace productos y totales, sin copiar líneas viejas; se vuelve a guardar únicamente con clic administrativo en «Guardar revisión», tras confirmar posible pérdida de correcciones locales. Prohíbe reprocesar ya publicadas. No cambia los PDF originales, hash, rutas, reservaciones, identificadores LP, RBAC o RLS.
- **No confundir impresión exclusiva COR1 con clasificación F:** `C19711.pdf` → COR1/A Coruña, `F19711.pdf` → COR2/Ferrol. El PDF original puede llevar ambos almacenes; cada hoja derivada impresa incluye **solo el almacén de la carga seleccionada** (COR1 para C y COR2 para F), nunca mercancía de otro. No hacer que F imprima COR1 por error ni modificar nombres del usuario.
- Nuevas pruebas `tests/mixed-warehouse-print.test.mjs` verifican filtro, límites de página, bloqueo mixto no seleccionado, reprocesado manual y que la hoja procesada para COR1 excluye referencias COR2; regresión UI `tests/navigation.test.mjs` impide reutilización de arrays de mercancía. Versión candidata `0.3.42`, caché PWA `v075`.
- **Estado actualizado:** PR [#54](https://github.com/josegude-ux/KONTROLA/pull/54) fusionada en rama operativa mediante squash `8f5195d9eab3491e5619fa5dd0f3d280f17410b5`; versión de código **0.3.42**. CI de PR `40361699342`: **259/259 pruebas, 0 fallidas** y `KONTROLA_DATABASE_OK migrations=6 workflow=passed revisions=passed stats=passed concurrency=passed archive=passed`. Validación posterior del commit fusionado, run `40361990497`: **success**. Publicación GitHub Pages no confirmada directamente: consultar versión en aplicación y no declarar instalada hasta verla. No se modificó Supabase real ni se reprocesó automáticamente `LP26-19711`; desde administración se debe pulsar «Reprocesar solo Ferrol» para `F19711.pdf`, luego «Guardar revisión», comprobar referencias y publicar solo tras revisión.

### 2026-10-26 — Regla operativa confirmada por el propietario: la preparación es EXCLUSIVA de COR1 (candidata 0.3.43)
- **Corrección expresa a la nomenclatura anterior:** `F19711.pdf` es la carga LP26-19711 con destino Ferrol, **puede incluir mercancía de COR_01_COR y COR_02_NAR en un mismo original**. La letra F no significa que el centro que prepara esa carga sea COR2. Las cargas con nombre C y F solo envían a preparación/revisión/operación la **parte COR_01_COR (A Coruña)**. No dividir ni crear otro LP; su identificador sigue siendo único.
- Al importar F/C, `src/admin.mjs` llama `parsePdfFile(...,{warehouse:"COR_01_COR"})`. `src/core.mjs` usa COR1 por defecto para F/C y permite extraer COR2 **solo mediante selección explícita para su hoja informativa**, sin guardado ni publicación. Se rechaza si no existe ninguna página verificable de COR1. Se conservan índices reales `pageNumbers` para reconstruir el PDF original parcial sin mezclar los otros almacenes. Páginas con ambos almacenes mezclados se siguen rechazando por seguridad.
- `src/admin.mjs` impide guardar/publicar carga procesable COR2 y solo deja reprocesar a COR1 las revisiones antiguas no publicadas; ninguna modificación silenciosa en Supabase. En revisiones publicadas se habilita «Imprimir COR1: PDF original + hoja detalle», que extrae exclusivamente páginas COR1 del PDF original guardado y añade la hoja por pasillos COR1. Usa `src/mixed-print.mjs`, con pdf-lib empaquetada localmente mediante `scripts/build-vendor.mjs`, disponible también offline. Es un **nuevo PDF**, sin modificar el PDF BC original ni crear segunda importación; la impresión/descarga sigue siendo una acción explícita.
- Acción **independiente y opcional** «Generar hoja detalle COR2 (sin procesar)» lee el mismo original, filtra COR2, muestra informe con rótulo **SOLO INFORMATIVA / COR2 NO SE PREPARA NI SE PROCESA**, sin RPC de escritura y sin enviar COR2 a preparación. El informe conservado en PDF respeta este subtítulo. Los listados de cargas publicadas quedan accesibles desde selector de administración para reimpresión.
- Los documentos originales, rutas de almacenamiento, hash, RLS, roles, Business Central, retención 90 días y cargas ya existentes se mantienen inalterados; no se migran ni modifican datos reales. La carga `LP26-19711` importada con v0.3.41/42 quedará a la espera de «Reprocesar SOLO COR1» y «Guardar revisión» por el administrador, antes de publicarse.
- Pruebas nuevas en `tests/cor1-primary-flow.test.mjs`: preparar F/C solo COR1, extraer detalle COR2 sin mezclar, rechazar COR2-only en preparación y componer PDF exacto COR1+detalle sin páginas COR2. Se actualizan pruebas heredadas `tests/filename-convention.test.mjs`, `tests/mixed-warehouse-print.test.mjs` y navegación. Candidata `0.3.43`, caché v076. PR [#55](https://github.com/josegude-ux/KONTROLA/pull/55) abierta sin fusionar. CI GitHub Actions run `40366610173` del HEAD `2b2a472ffb8e7a6ed121e64ec980f7b43e36ebee`: **266/266 tests aprobados, 0 fallos**, dependencias navegador verificadas, `KONTROLA_DATABASE_OK migrations=6 workflow=passed revisions=passed stats=passed concurrency=passed archive=passed`. **Actualización publicada (2026-10-26):** PR #55 fusionada (squash `b68aecce46756b4f5098b253b0fcbf4478e57145`); GitHub Pages run [`40367586250`](https://github.com/josegude-ux/KONTROLA/actions/runs/40367586250), jobs build y deploy ambos **SUCCESS**, verificación posterior `40367593067` **SUCCESS**. Rama operativa y `version.json` indican **0.3.43**. Enlace https://josegude-ux.github.io/KONTROLA/. No se ha modificado la base de datos ni borrado/reimportado cargas. **Pendiente prueba manual con PDF real F19711 y verificación visual de la versión instalada en el dispositivo del usuario**, conservando la posibilidad de volver a consultar el histórico.

### 2026-10-26 — Recuperación funcional Control de Cargas v1.3 → VISURA PREPARA (candidata 0.3.44)
- **Referencias aportadas por el usuario:** capturas `Carga actual`, `Preparación por pasillos` y `SIN UBICACIÓN` de ControlDeCargas Windows local v1.3, con fuentes `ControlDeCargas.pyw`, `motor.py`, `informes.py`, `impresion.py`, instrucciones y dependencias. Comparación con la rama operativa 0.3.43: VISURA ya agrupa mercancía por pasillos y tiene detalle y reportes, pero no disponía de la **matriz tabular por unidades** ni de la **hoja resumen A4 única con casillas HECHO**. No reconstruir ni sustituir los flujos existentes.
- Desarrollo aislado en `feat/prepara-tabla-pasillos-a4-desktop-20261026`, a partir de `cursor/verificacion-fisica-cargas-8ba0`, 0.3.43. Nuevo `src/aisle-matrix.mjs` reutiliza `agruparPasillos` y produce matriz, totales por formato (CAJA, BOTELLA, PACK, PAQUETE y otros), referencia sin ubicación individual con código/descripción/cantidad/unidad y fila de total; no asigna ubicaciones ficticias ni mezcla unidades por conversión. **Solo lectura**, sin llamadas a RPC ni escrituras.
- `index.html` y `src/app.mjs`: nueva matriz por pasillos con fila seleccionable que despliega el detalle existente; tarjetas de referencias, total de unidades por formato, zonas y pendientes sin ubicación; botón `Guardar listado A4` en carga de preparación. `styles.css`: tabla legible, desplazamiento horizontal en móviles y primer campo fijo. El detalle original permanece.
- `src/print-pdf.mjs`: admite nuevo tipo `resumen_pasillos` con **exactamente una página A4**, casilla `HECHO` por pasillo, columnas de unidades, total general por formato, datos de carga y detalle de **todas** las referencias SIN UBICACIÓN. Si hay más de 27 zonas, más de 9 formatos o no caben datos legibles, cancela con error descriptivo en vez de omitir líneas o imprimir una segunda página. Salida local PDF nueva sin modificar original. En administración, `Guardar listado A4 COR1` disponible solo para cargas publicadas COR1, junto a la hoja detallada existente.
- **Invariantes prioritarias**: `F19711.pdf` puede incluir COR1 y COR2; solo **COR1** se prepara, se procesa y se imprime en la parte principal. COR2 sigue como hoja independiente **solo informativa**. No tocar motor de reconocimiento, almacenes, usuarios, nombres F/C, roles, carga LP, rutas PDF, impresión original+detalle, historial, retención ni Supabase. La adaptación PDF no copia la impresión directa a Windows de la app antigua (trabajos separados, driver GDI, simplex) porque VISURA es PWA/iPhone.
- Se añade prueba `tests/aisle-matrix-a4.test.mjs` con formatos, faltas de ubicación, A4 único, prohibición COR2, saturación de hoja y ausencia de operaciones de persistencia. La hoja detallada anterior y las pruebas de carga siguen presentes. Versión **0.3.44**, caché PWA v077. **Estado final, 26/10/2026:** PR [#56](https://github.com/josegude-ux/KONTROLA/pull/56) **fusionada** en la rama operativa con squash `fb2d0e60df197ff55f89d27a9969981abef4fe90`; [CI de la PR, run 40372922160](https://github.com/josegude-ux/KONTROLA/actions/runs/40372922160): **275/275 pruebas correctas, 0 fallidas** y DB/RLS/concurrencia validados sobre base temporal; [CI posterior a la fusión, run 40373666056](https://github.com/josegude-ux/KONTROLA/actions/runs/40373666056): **SUCCESS**; [publicación GitHub Pages, run 40373665982](https://github.com/josegude-ux/KONTROLA/actions/runs/40373665982): build **SUCCESS**, deploy **SUCCESS**. `version.json` confirma 0.3.44 en GitHub. **Pendiente:** prueba visual con un PDF real de carga COR1 desde la sesión del usuario para confirmar distribución, casillas HECHO y el impreso en una A4. No se han modificado datos de Supabase ni eliminado cargas. El nuevo listado A4 es adicional, no reemplaza la hoja detallada ni modifica el original; la mercancía COR2 continúa solo informativa.

### 2026-10-26 — Ajustes autorizados del A4 real LP26-19735, versión 0.3.45
- **Origen de aprobación:** el usuario ha adjuntado el documento auténtico `VISURA_LP26-19735_COR1_LISTADO_PASILLOS_A4.pdf`: una página A4, 13 pasillos y zonas, 88 referencias, matrícula 4863JPP, totales separados 236 CAJA / 109 BOTELLA / 2 PACK / 2 BARRIL / 1 GAS / 2 UD. La cifra anterior **352** era suma no comparable de unidades de distintos tipos. El usuario autoriza explícitamente «ACTUALIZA AHORA».
- **Alcance acotado:** crear versión **0.3.45** sobre la rama operativa 0.3.44, sin tocar parser Business Central, PDF original, RLS, roles, Supabase, usuarios, cargas, impresión COR1 original+detalle ni hoja informativa COR2.
- `src/aisle-matrix.mjs` añade matrícula original y número de referencias COR1 recalculado en el modelo del listado. `src/print-pdf.mjs` añade ambos en la cabecera, adapta repartidor sin solaparse, agranda casillas HECHO hasta 20 puntos y utiliza el espacio libre para aumentar filas hasta 34 puntos. Elimina columna TOTAL por pasillo y cifra global de unidades heterogéneas del PDF; se mantienen los totales **por formato** en la fila TOTAL. Nota explícita «NO sumar unidades distintas». No se oculta ningún artículo SIN UBICACIÓN ni se admite impresión ilegible en una página A4.
- `src/app.mjs` deja de representar la falsa suma conjunta de unidades: sustituye tarjeta por «Tipos de unidad», elimina la columna TOTAL mixto y conserva la fila de totales por cada tipo. No se elimina la suma interna de modelo usada por pruebas antiguas para compatibilidad, pero deja de exhibirse como bultos.
- `tests/aisle-a4-19735-metadata.test.mjs` añade un fixture sintético de la distribución de LP26-19735 (88 líneas, 13 zonas y seis unidades) para verificar una página, matrícula, referencias, casillas y **ausencia del ficticio 352**. El documento auténtico del usuario sirve como referencia de diseño; nunca se ha reimportado a la base de datos.
- Nueva caché `v078` y versión `0.3.45` sincronizadas. **Publicado 2026-10-26:** [PR #59](https://github.com/josegude-ux/KONTROLA/pull/59) fusionada en la rama operativa mediante squash `d85832c730a95faeb18755ff5ba5ebb5c3c5ac80`. [Prueba CI de PR, run 40389282595](https://github.com/josegude-ux/KONTROLA/actions/runs/40389282595): **279 pruebas, 279 correctas, 0 fallidas**; RLS/migraciones/concurrencia comprobadas en BD temporal. CI posterior a la integración (runs `40389517061` y `40389525537`): ambos **SUCCESS**. [Publicación GitHub Pages, run 40389516798](https://github.com/josegude-ux/KONTROLA/actions/runs/40389516798): **build SUCCESS, deploy SUCCESS**; `version.json` en rama operativa = **0.3.45**. No se han modificado cargas reales, documentos originales, Supabase o roles. **Pendiente:** abrir app en dispositivo y obtener nuevo A4 para comprobar impresión real de cabecera, casillas y ausencia de 352; no declarar probada impresión física.

> **REUNIFICACIÓN DE RAMAS (18/11/2026, línea 200).** `main` vuelve a ser la referencia (R6 §6): incorpora toda la rama `cursor/verificacion-fisica-cargas-8ba0` y GitHub Pages publica desde `main`. La ficha de continuidad que existía en `main` (25/10/2026, incluye el piloto VISURA AUTO-DEV) se conserva íntegra en [historico/CONTINUIDAD-main-20261025.md](historico/CONTINUIDAD-main-20261025.md). La rama `cursor/verificacion-fisica-cargas-8ba0` queda congelada.

### 2026-12-22 — 0.3.122: informes de yogures y leche
- Etiquetas de carga guarda en `visura_lacteos_hojas` (una fila por carga; vale la impresa más tarde) las hojas con lácteos, y muestra «Resumen del día» y «Evolución del trabajo» (`src/informe-lacteos*.mjs`). Una hoja cuyas líneas no suman el TOTAL impreso no se guarda y se avisa.
- Migración `visura_lacteos_hojas` aplicada en Supabase el 22/12/2026 (versión 20261222095808). Reversión: revertir la PR; la tabla es independiente.

### 2026-12-22 — 0.3.123: lácteos sin devoluciones
- Decisión de Jose: las devoluciones no son trabajo de preparación. Se usan solo para cuadrar el TOTAL al leer y no se guardan ni cuentan (`soloPreparacion`). Sin cambios en el servidor.

### 2026-12-22 — 0.3.124: PDF mezclados
- `clasificarHoja`: para los informes de lácteos solo valen las hojas de los repartidores FC121, FC126, FC141 y FC146 (por cliente o conjuntas; llevan números de carga distintos). Las cargas normales se cuentan como descartadas y las dudosas se avisan. En las conjuntas, las entregas salen de «Nº visitas». Sin cambios en el servidor.

### 2026-12-22 — 0.3.125: descartes comprobados en el servidor
- Al subir hojas en el panel ya no se pregunta «Este dispositivo no tiene registro de descartes»: se consulta `visura_f3a_estados` (solo lectura) y se pide confirmación solo si la carga consta como `descartada`. Sin respuesta del servidor se importa y queda anotado en incidencias. Sin cambios en el servidor.
- Hoy nadie puede descartar cargas desde la app: las RPC `visura_f3a_descartar_lote` y `visura_f3a_restaurar` no están habilitadas para usuarios y no hay botón.

### 2026-12-22 — 0.3.127: hojas de carga por cliente en el panel
- El panel admite la «Hoja de carga agrupado por cliente» (`src/hoja-por-cliente.mjs`): se guarda como UNA carga, sumando cada referencia de todos los clientes; cada cliente se comprueba contra su «TOTAL:» y las devoluciones no cuentan. Al imprimir salen las hojas de cada cliente sin las firmas. Sin cambios en el servidor.
- Si la carga ya está en el panel con el otro formato y la misma mercancía, se conserva la que estaba (operario, tiempos y verificación).
- La hoja no indica almacén: las de camión FR (Ferrol) se rechazan con aviso, porque pueden mezclar COR_01 y COR_02.
- No alimenta los informes de yogures y leche: esos siguen saliendo solo de «Etiquetas de carga».

### 2026-12-22 — 0.3.126: almacenamiento lleno en iPhone y arreglos del panel
- Causa: `localStorage` lleno (~5 MB de cargas). El SDK de Supabase, si no puede escribir, guarda la sesión solo en memoria: al pasar de la app al panel (otra página en iPhone) no había sesión, rol, descargas ni marcas de impresa, y las cargas nuevas no cabían.
- `src/almacen-cargas.mjs`: las cargas de hace más de 3 días pasan a IndexedDB (`visura_cargas_archivo<ámbito>`); solo salen de `localStorage` cuando consta la escritura. `liberarEspacio()` se ejecuta en la app antes de crear el cliente. Control de Cargas lee también el archivo.
- Sincronización: marcas de impresa antes que los PDF, tandas de 25 seguidas hasta terminar y límite de consulta 1000.
- Pantalla: tarjeta a todo el ancho sin casilla de marcar; filtros sin `z-index` sobre la cabecera; «Todas», «Hoy» y «Todo el historial» apagan «Sin imprimir»; la lista de operarios se coloca en la zona visible del marco.
- Sin cambios en el servidor. Reversión: antes de revertir hay que devolver el archivo a `localStorage` (las cargas antiguas no se verían con el código anterior).

### 2026-12-22 — 0.3.128: buscar cargas por observaciones
- «Buscar carga» del panel busca también en las observaciones, sin distinguir mayúsculas ni tildes (`coincideBusquedaCarga`). Para las cargas compartidas que aún no están en el aparato se leen de `visura_p3_cabeceras` (solo lectura, últimos 14 días) y se muestran en su tarjeta. Respeta los filtros de fecha y ruta. Sin cambios en el servidor.

### 2026-12-22 — 0.3.129: lácteos fuera de «Frío del día»
- Las cargas de lácteos no entran en «Frío del día» (contador, fichas y listado FRÍO); el aviso dice cuáles quedan fuera. `esCargaDeLacteos`: repartidor de lácteos con algún lácteo, o más de la mitad de las referencias. Una carga normal con algo de queso o mantequilla sigue contando.
- Al leer el PDF se guarda `repartidorCodigo` (antes se perdía). FC127 se añade a los repartidores de lácteos, también para los informes.
- La marca FRÍO de la hoja de reparto no cambia. Sin cambios en el servidor.

### 2026-12-22 — 0.3.130: observaciones en grande en la hoja de carga impresa
- Las observaciones salen en una franja a todo el ancho, bajo repartidor/matrícula y destino, en todas las hojas de la carga (`src/cabecera-impresion.mjs`). Jose eligió esta colocación sobre una muestra. El ERP las limita a 30 caracteres: caben en una línea.
- Con franja, la hoja original baja 23 mm y mide como mucho 246 mm; sin observaciones queda como antes (10 y 259 mm). Las hojas por cliente usan las del servidor si las hay.
- La letra de repartidor y matrícula se ajusta al hueco: antes, con nombres largos sin apodo, se cortaba la matrícula. Sin cambios en el servidor.

### 2026-12-22 — 0.3.131: elegir operario en «Carga controlada» en bloque
- Si alguna de las cargas marcadas no tiene operario, se abre una ventana para elegirlo (o seguir sin él, o cancelar). Se aplica solo a las que no lo tienen; las demás conservan el suyo.
- Con operario se usa `cerrarHecha` (exige conexión, sin hora de inicio inventada). Los fallos se avisan por carga. Sin cambios en el servidor.

### 2026-12-22 — 0.3.132: lácteos aparte en los informes
- Informe de preparadores (día, acumulado y errores), Cierre del día y Estadísticas locales: las cargas de lácteos salen en su propio apartado y no entran en los totales ni en los % del resto.
- `leerCodigosLacteos` decide con datos del servidor (igual en todos los aparatos): regla `esCargaDeLacteos` sobre `kontrola_cargas.productos`, más las hojas de `visura_lacteos_hojas`. Lácteos del acumulado = todas menos el resto, con el `p_excluir` que ya tenían las funciones.
- Lee la mercancía de las cargas del año en páginas de 500: si con los años se nota lento, conviene pasarlo a una función del servidor (necesita el OK de Jose). Sin cambios en el servidor.

### 2026-12-23 — 0.3.133: barriles de Ferrol sumados y con hoja por repartidor
- «Frío del día» de Ferrol: en el listado, los barriles van sumados por artículo (`sumarPorArticulo` en `src/orden-bultos.mjs`) con total, en lugar de una línea por carga. El frío sigue por carga y repartidor.
- Además sale una hoja de barriles por carga (`fichaBarrilesIndividual`), con el mismo formato que la ficha de frío y detrás de ellas. Sigue la misma regla de «Sin imprimir» + marcadas. Coruña no cambia.

### 2026-12-23 — 0.3.134: listado por pasillos agrupado y sin datos repetidos
- La hoja «Listado de preparación por pasillos» del panel ya no repite lo que está en la hoja del PDF: queda un renglón con repartidor, matrícula y número de carga (más el destino si se imprime una carga suelta) y los totales por unidad en una tira corta. Siguen los avisos de incidencias y de artículos sin ubicación.
- Pasillos agrupados y renombrados por Jose (`src/grupos-pasillos.mjs`): A+B+C Retornable, E NR, F Agua no retornable, G+H Refresco no retornable, I+J Vino, K Destilados, T Barriles, L Leche. Cada formato en su columna. Lo que no nombró (frío, sin ubicación, otros pasillos) sale en su propia línea. Igual en Coruña y Ferrol: es el mismo almacén.
- Debajo de la tabla, la imagen de Jose con la colocación de los palés en 4463MGT, 4528MGC y 0357MLS (`src/plano-palets.mjs`, lista `PLANOS` por matrícula). No añade páginas: `encajarPlanos` mide el hueco y, si no se leería (menos de 120 mm de ancho), la quita.
- Sin cambios en el servidor. Pendiente de confirmar en papel y en iPhone real.

### 2026-12-23 — 0.3.135: dibujo del camión también en la carga suelta
- Jose reimprimió la LP26-24091 y no salió el dibujo: al imprimir desde la ficha de una carga no se incluía. Ahora sale, y esa impresión usa el mismo documento (`printPrepared`) que la del panel.
- Si el dibujo no se puede cargar, no bloquea la impresión y se avisa. La letra del documento impreso no se agranda sola en el móvil (`text-size-adjust`), para que el hueco se mida bien.
- Prueba de navegador de las dos vías en `tests/prueba3-filtros-browser.spec.mjs`. Pendiente de confirmar en iPhone real.

### 2026-12-24 — 0.3.136: fotos voluntarias al revisar cargas
- Jose eligió «Voluntarias, con aviso al cerrar»: fotos de los palés y de artículos con error (`src/fotos-carga.mjs`). Al cerrar la revisión se recuerda lo que falta, pero deja seguir.
- Servidor: tabla `visura_p3_fotos`, carpeta privada `visura-fotos-carga` y funciones `visura_p3_foto_*`. Hora y autor los pone el servidor. Máximo 12 fotos por carga y 400 MB en total (el plan gratuito tiene 1 GB, común con los PDF).
- Borrado a los 14 días: Supabase no deja borrar archivos por SQL, así que lo hace la app al abrir Control de Cargas (como mucho cada 6 h). Una foto caducada deja de verse aunque el archivo aún no se haya retirado.
- Las fotos sin subir están solo en memoria mientras la app siga abierta (no en localStorage, por el problema del iPhone) y se reintentan solas.

### 2026-12-24 — 0.3.137: enviar por correo las cargas con sus fotos
- Botón «Enviar fotos por correo» en Control de Cargas (`src/correo-fotos.mjs`): se eligen cargas, se prepara un PDF y se abre el menú de compartir del aparato. La app no envía nada sola. Sin cambios en el servidor.
- Dos toques (preparar y enviar) porque el iPhone solo abre el menú de compartir justo después de un toque. Límite de 15 MB de fotos por correo. Uso interno: lleva el nombre del preparador.

### 2026-12-24 — 0.3.138: «Eliminar cargas» borraba todo
- El botón vaciaba todas las cargas del aparato sin mirar las casillas (Jose lo pulsó; el servidor no se tocó y las recientes volvieron solas). Ahora es «Eliminar marcadas (n)»: solo las marcadas que se ven, con la lista en la confirmación. Sin marcadas, está desactivado.
- Sigue siendo un borrado del aparato: lo publicado de los últimos 7 días vuelve con la sincronización. Quitar una carga en todos los aparatos necesita un cambio en el servidor.

### 2026-12-24 — 0.3.139: volver solo a la lista tras confirmar
- Jose: tras «Carga controlada» y su confirmación había que pulsar «Volver». Ahora el panel vuelve solo a la lista; si se cancela o el servidor lo rechaza, se queda en la carga. Igual en Control de Cargas al cerrar la revisión.

### 2026-12-24 — 0.3.140: un solo correo con todas las cargas del día
- Jose no quiere un correo por carga. «Enviar cargas por correo» marca de entrada todas las del día (Coruña y Ferrol), con o sin fotos. El PDF empieza con la lista (matrícula, preparador, revisión, incidencias) y sigue con una hoja por carga con fotos.
- Antes de prepararlo se trae lo último del servidor; sin conexión no se prepara. Si las fotos pasan de 15 MB, se hacen más pequeñas.

### 2026-12-24 — 0.3.141: el correo se abre con el último día trabajado
- Jose lo envía pasada la medianoche o cuando la pantalla ya muestra un día sin cargas. Ahora se eligen todas las de la fecha de carga más reciente con alguna empezada, controlada o revisada (`diasDeCargas`), sin depender del reloj ni de festivos. Un desplegable permite elegir otro día.

### 2026-12-24 — 0.3.142: el día de trabajo salta los festivos
- El 24/12 por la tarde Control de Cargas y el panel mostraban el 25/12. Además, el panel no registraba en el estado compartido las cargas del 28, porque solo sube las del día de trabajo.
- `diaDeTrabajo` (un único cálculo para ambos) salta festivos de España y Galicia. Si un festivo tiene cargas, se trabaja; si el día calculado no tiene y hay otro en los 4 siguientes (festivo local), pasa a ese. Festivos añadidos por la Xunta un año concreto: `FESTIVOS_DEL_ANIO`.

### 2026-12-28 — 0.3.143: dibujo de los palés de la furgoneta 5597LHM
- Jose pide dibujar los camiones y furgonetas de Coruña (Ferrol no). Primero: VW Crafter 35 L4H3, dos europeos juntos delante y detrás un americano y un europeo; opción A con el europeo entre ruedas, B con el americano.
- Dibujo propio a escala con medidas de la ficha del modelo. La posición de los pasos de rueda a lo largo es aproximada.

### 2026-12-28 — 0.3.144: dibujo de los palés del vehículo 6728FXK
- Jose: 6 palés americanos a lo largo, 3 a cada lado. Medidas de la caja sin confirmar, no se escriben en el dibujo. La matrícula se deduce de la conversación; Jose no la dijo expresamente.

### 2026-12-28 — 0.3.145: dibujo de los palés de 9548MHK, 5346FNP
- 9548MHK (Citroën Jumper L2H2): 4 europeos, dos delante juntos y dos detrás a lo ancho. Largo y ancho útiles de la ficha del modelo; pasos de rueda aproximados. Matrícula deducida de la conversación.
- 5346FNP (Camión): 6 americanos y 4 europeos; en cada lado, 2 americanos a lo largo, 2 europeos de punta y 1 americano a lo largo. Caja aproximada, sin medidas escritas. Matrícula deducida de la conversación.

### 2026-12-28 — 0.3.146: dibujo de los palés de 2554JRM, 4654FRW, 9228FKG, 4863JPP, C4161BN
- 2554JRM (Camión): 6 americanos a lo largo, 3 a cada lado, y al final un europeo de punta con un hueco al lado. Caja aproximada; el lado del hueco no lo ha dicho Jose.
- 4654FRW (Camión): igual que 5346FNP (dicho por Jose).
- 9228FKG (Camión): igual que 5346FNP (dicho por Jose).
- 4863JPP (Camión): igual que 4463MGT (dicho por Jose).
- C4161BN (Camión): igual que 4463MGT (dicho por Jose).

### 2026-12-28 — 0.3.147: dibujo de los palés de 5597LHM, 4463MGT, 2554JRM
- 5597LHM (VW Crafter 35 L4H3): palés pegados entre sí y el último hasta la puerta trasera (dicho por Jose). Se quitan las medidas: las de la ficha del modelo no cuadran con eso.
- 4463MGT (Camión de 8 palés): se quita «IVECO Eurocargo 2024» del dibujo que comparte con 4528MGC, 0357MLS, 4863JPP y C4161BN; uno es Renault con la misma caja.
- 2554JRM (Camión): el europeo, más centrado y pegado a los americanos; se mantiene «HUECO».

### 2026-12-28 — 0.3.148: dibujo de los palés de 4863JPP, C4161BN
- 4863JPP (Camión de 8 palés): solo la opción de 8 americanos; Jose corrige que la opción B no se puede poner en este camión.
- C4161BN (Camión de 8 palés): igual que 4863JPP, solo 8 americanos (dicho por Jose).

### 2026-12-28 — 0.3.149: dibujo de los palés de 7678JSF
- 7678JSF (Camión): según el croquis a mano de Jose: 4 americanos y 5 europeos, con una separación en escalón entre la parte delantera y la trasera. Caja aproximada.

### 2026-12-28 — 0.3.150: dibujo de los palés de 5597LHM, 6728FXK, 9548MHK, 5346FNP, 4463MGT, 4863JPP, 2554JRM, 7678JSF
- 5597LHM (VW Crafter 35 L4H3): palé americano en blanco y europeo en oscuro, con el nombre dentro (Jose: no se distinguían).
- 6728FXK (Mitsubishi Canter): palé americano en blanco y europeo en oscuro, con el nombre dentro (Jose: no se distinguían).
- 9548MHK (Citroën Jumper L2H2): palé americano en blanco y europeo en oscuro, con el nombre dentro (Jose: no se distinguían).
- 5346FNP (Camión): palé americano en blanco y europeo en oscuro, con el nombre dentro (Jose: no se distinguían).
- 4463MGT (Camión de 8 palés): palé americano en blanco y europeo en oscuro, con el nombre dentro (Jose: no se distinguían). La imagen de Jose se sustituye por el dibujo a escala con la misma colocación.
- 4863JPP (Camión de 8 palés): palé americano en blanco y europeo en oscuro, con el nombre dentro (Jose: no se distinguían). La imagen de Jose se sustituye por el dibujo a escala con la misma colocación.
- 2554JRM (Camión): palé americano en blanco y europeo en oscuro, con el nombre dentro (Jose: no se distinguían).
- 7678JSF (Camión): palé americano en blanco y europeo en oscuro, con el nombre dentro (Jose: no se distinguían).

### 2026-12-28 — 0.3.151: dibujo de los palés de 5597LHM
- 5597LHM (VW Crafter 35 L4H3): pasos de rueda en la mitad del hueco entre los dos primeros palés y la puerta trasera (dicho por Jose). Las opciones se distinguen por el palé de la puerta.

### 2026-12-28 — 0.3.152: dibujo de los palés de 4463MGT
- 4463MGT (Camión de 8 palés): (también 4528MGC y 0357MLS) el europeo E1, del mismo tamaño que E2 y E3, se junta al P6 y el hueco queda atrás, junto a la puerta (dicho por Jose).

### 2026-12-30 — 0.3.153: clientes de cada artículo en Consulta de artículos
- Se suben ahí mismo los PDF de facturas de cada carga («LPxx-xxxxx DOC») y bajo cada artículo salen sus clientes, cantidad y teléfono (pedido por Jose). Módulo `src/facturas-cliente.mjs`.
- No se guardan NIF, precios ni firmas; los envases no cuentan. Se retira a los 90 días.
- Migración `20261230200000_visura_facturas_clientes.sql`: tabla y dos funciones nuevas.
- En una carga preparada, o llegado su día, la ubicación es el camión.

### 2026-12-30 — 0.3.154: matrículas con observaciones y check (solo administración)
- Botón «Matrículas» en el inicio: repartidor, matrícula y observaciones como en la hoja impresa, y un check por camión (pedido por Jose, solo para su usuario). Módulo `src/muelle-matriculas.mjs`.
- El check se guarda por carga: una carga que entra después devuelve el camión a «Faltan».
- Migración `20261230220000_visura_muelle_matriculas.sql`: tabla nueva; cada usuario solo ve sus checks.
- Las cargas sin matrícula en el PDF («Huecos») y las de Ferrol no se incluyen (Jose). Si un camión lleva varias, sale una sola observación: la «1» si son la misma ruta numerada y, si no, la más larga; el check las marca todas.

### 2026-12-30 — 0.3.155: nombres de artículo escritos por el administrador
- Desde la ficha del artículo en Control de Cargas, el administrador escribe el nombre que se ve al revisar (src/nombres-articulo.mjs, tabla visura_articulo_nombres). Se ve en todos los aparatos; sin nombre propio sale el del ERP. No admite el mismo nombre en dos artículos. Datos guardados y correos mantienen la descripción original; el buscador admite ambas.

### 2026-12-31 — 0.3.156: pedidos de entrega por cliente (solo administración)
- Botón «Pedidos por cliente»: cargas del día → clientes con dirección y teléfono → productos con el formato de la comprobación (lista o uno a uno). Pedido por Jose para los repartidores; primero lo prueba él. Módulo `src/pedidos-cliente.mjs`.
- Sale del PDF de facturas («DOC»), sacado la víspera. El lector admite ahora páginas con solo totales y albaranes por cuenta de otro proveedor (código sin PRD, cantidades en unidades sueltas que se pasan a cajas).
- Migración `20261231100000_visura_pedidos_cliente.sql`: dirección en las facturas y tabla `visura_pedidos_marcas`. La marca guarda la cantidad pedida: si el PDF cambia, el artículo vuelve a pendiente. Sin cobertura, cola en el aparato.
- Para abrirlo a repartidores hace falta un acceso que solo vea su carga: el rol «operario» ve todas.

### 2026-12-31 — 0.3.157: buscador de clientes en «Pedidos por cliente»
- Busca por nombre o dirección en todas las cargas de la fecha, y dentro de una carga abierta. Pedido por Jose. Sin cambios de servidor: los datos de cada carga se piden al empezar a buscar.

### 2026-12-31 — 0.3.158: orden de reparto en «Pedidos por cliente»
- «Ordenar para el reparto»: pulsar los clientes en orden, o mover uno a su puesto. Pedido por Jose.
- Migración `20261231130000_visura_pedidos_orden.sql` (tabla `visura_pedidos_orden` y dos funciones). Una carga sin orden propone el de otras con clientes en común. Si el servidor no la tiene aplicada, el botón no sale.

### 2026-12-31 — 0.3.159: acceso para repartidores
- Una cuenta de `visura_repartidores` (no está en `usuarios_app`) solo ve «Pedidos por cliente» y solo las cargas en las que sale como repartidor. No sube PDF. Pedido por Jose para Ponte.
- Migración `20261231150000_visura_repartidores.sql`. Alta: cuenta en auth.users + fila con sus nombres tal como los deja `visura_nombre_reparto`.
- Sus cargas del día se guardan solas en el aparato; la app se puede abrir sin cobertura mientras la sesión siga vigente.

### 2026-12-31 — 0.3.160: resumen de incidencias del día en «Pedidos por cliente»
- Lista de lo marcado con ⚠, por repartidor y cliente. Pedido por Jose. Cada repartidor ve solo lo de sus cargas (lo limita el servidor). Sin cambios de servidor.

### 2026-12-31 — 0.3.161: lo que sobra al terminar el reparto
- En «Pedidos por cliente» la incidencia de un artículo solo puede ser «Falta» o «Roto»: el repartidor no sabe lo que sobra hasta acabar. Pedido por Jose. La verificación de cargas conserva todos los tipos.
- Con todos los clientes comprobados se pregunta si sobra mercancía y se compara con lo que faltó. También sale en el resumen de incidencias del día.
- Migración `20261231170000_visura_pedidos_sobrantes.sql`: tabla `visura_pedidos_sobrantes` y dos funciones.

### 2027-01-01 — 0.3.162: tarjeta con foto para «Pedidos por cliente»
- Pasa de botón al final del inicio a tarjeta verde entre Operaciones y Administración. Foto de Jose, recortada por la derecha. Sigue visible solo para administración.
