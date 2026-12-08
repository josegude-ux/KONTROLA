# VISURA 15 · Matriz de decisión de autoridad y sincronización
Estado: PROPUESTA LAB · D1–D4 FUNCIONALMENTE ACEPTADAS (D4: procedimiento de cambios pendiente) · D5–D8 PENDIENTES
Ámbito: Panel de Cargas PRUEBA_3 ↔ KONTROLA · PREPARA ALMACÉN
No autoriza integración, RPC, migraciones, doble escritura ni publicación.

## 1. Hechos técnicos que condicionan la decisión

- Panel de Cargas / PRUEBA_3 mantiene su circuito con `visura_p3_cargas`, `visura_p3_operarios` y RPC `visura_p3_comando`.
- KONTROLA mantiene otro circuito con `kontrola_cargas`, `kontrola_preparaciones` y operaciones de inicio/finalización propias.
- Los catálogos/identidades y las operaciones actuales no son un mismo modelo compartido. Un refresco de interfaz no sincroniza el estado.
- Los contratos vigentes restringen modificar directamente las tablas `kontrola_*` y `visura_p3_*` desde el circuito ajeno.
- El contrato LAB VISURA 15 define como propuesta una clave documental almacén + LP + SHA-256 + revisión, mapeo explícito de operarios, UUID idempotente, reloj servidor, control de versión, cola offline y auditoría append-only.
- La decisión funcional D1 ya define la entrada y selección de circuito: Panel de Cargas inicia y enruta; el cierre directo pertenece al Panel y la verificación/cierre revisado a Control de Cargas. Sigue pendiente concretar el contrato técnico de autoridad por transición. No se presupone que los dos circuitos deban fusionarse.

## 2. Alternativas de autoridad

| Alternativa | Autoridad de estado | Papel del otro módulo | Ventajas | Riesgos / costes |
|---|---|---|---|---|
| A · Panel inicia y enruta; autoridad por circuito | El Panel de Cargas inicia el control y decide la ruta. Si no hay revisión, registra FINALIZADA_SIN_REVISION. Si deriva a revisión, KONTROLA gobierna la verificación y registra FINALIZADA_VERIFICADA. | KONTROLA recibe las cargas derivadas y es autoridad de sus transiciones de revisión; el Panel conserva la decisión de ruta y refleja el resultado confirmado. | Respeta la operativa descrita y evita obligar a revisar todas las cargas. Distingue cierre administrativo directo de cierre verificado. | No es un maestro único global: exige contrato de eventos/estados, propietario claro de cada transición y conciliación del histórico común; sin doble escritura sobre la misma transición. |
| B · KONTROLA maestro | KONTROLA decide preparación, operario, reloj y cierre | Panel de Cargas solicita comandos mediante adaptador y muestra estado confirmado | Centraliza preparación y trazabilidad en KONTROLA | Requiere adaptar el Panel y definir compatibilidad con los contratos PRUEBA_3 existentes |
| C · Coordinador transaccional dedicado | Servicio/contrato coordinador único decide comandos y estado canónico | Ambos módulos son clientes; reciben confirmaciones/proyecciones | Separa dominio de preparación de las dos interfaces y facilita idempotencia | Mayor complejidad operativa; requiere propietario, disponibilidad, versionado y despliegue independiente |
| D · Sin integración de estado | Cada módulo conserva su estado aislado | Intercambio manual/documental, sin prometer sincronización automática | Menor riesgo y conserva contratos actuales | No resuelve el requisito de reflejo automático; persiste duplicidad operativa |

Ninguna alternativa se considera aprobada. No debe inferirse una elección por la existencia de este documento.

## 3. Reglas comunes, cualquiera que sea la alternativa

1. Una sola autoridad por transición: no doble escritura independiente desde ambos clientes.
2. Identidad de carga: almacén + LP + SHA-256 + revisión documental; LP aislada no identifica inequívocamente un documento.
3. Identidad de operario: correspondencia explícita, única y autorizada entre catálogos. No emparejar por nombre aproximado.
4. Comando idempotente con UUID estable; mismo UUID y mismo payload devuelve el resultado previo; mismo UUID con payload distinto es conflicto.
5. Reloj de servidor como referencia de duración; cliente conserva hora local solo como metadato de diagnóstico si se autoriza.
6. Control optimista de versión y rechazo explícito de transiciones obsoletas.
7. Las cargas no se reasignan; no existe transición de cambio de operario ni reinicio de tramo por reasignación.
8. Offline: cola local de comandos, reintento idempotente y conciliación visible. No inventar confirmaciones locales como si fueran estado confirmado.
9. Historial append-only con actor, comando, resultado, versión y timestamps de servidor; el motivo, si se aporta voluntariamente, no es obligatorio.
10. Las modalidades ALMACÉN y TANQUES mantienen contratos y estados separados; esta propuesta no las mezcla.

## 4. Decisiones funcionales que deben aprobar los responsables

| ID | Decisión | Opciones / pregunta | Consecuencia si queda pendiente |
|---|---|---|---|
| D1 | Autoridad y selección del circuito | Resuelta funcionalmente: Panel inicia y enruta; cierre directo sin revisión en Panel; revisión y cierre verificado en Control de Cargas. La autoridad técnica de cada transición debe respetar esa separación. | No implementar integración hasta definir el contrato técnico y los límites de cada escritor |
| D2 | Asignación e inicio | Resuelta funcionalmente: Panel de Cargas asigna al operario antes de derivar la carga; Control de Cargas la recibe con esa asignación. El reloj comienza en el momento en que el Panel asigna al operario y envía la carga a Control de Cargas. | No implementar adaptador ni sincronización hasta aprobar el contrato técnico |
| D3 | Cierre, abandono y reapertura | Resuelta funcionalmente: Panel cierra FINALIZADA_SIN_REVISION; Control de Cargas cierra FINALIZADA_VERIFICADA. Las cargas no se reasignan; la asignación del Panel se mantiene durante todo el circuito. Las cargas derivadas que no puedan completarse se marcan ABANDONADA y se cierran definitivamente, sin reapertura y sin exigir ni registrar motivos obligatorios. | No implementar transiciones adicionales |
| D4 | Catálogo de operarios | El Panel de Cargas mantiene el catálogo maestro. El administrador del sistema autoriza altas, bajas, modificaciones y correspondencias. Los responsables de módulo pueden solicitar cambios, pero no aprobarlos. Control de Cargas consume el catálogo/correspondencias autorizados y no mantiene un maestro paralelo. | Ningún cambio entra en vigor sin autorización administrativa; conservar trazabilidad de solicitud, aprobación y aplicación. No automatizar cambios ni emparejamientos sin contrato aprobado |
| D5 | Carga documental | ¿Quién certifica almacén, LP, hash y revisión vigente? | Rechazar conciliación ambigua |
| D6 | Offline | ¿Se permite iniciar/cerrar offline o solo en línea? ¿Qué UX ante conflicto? | No garantizar continuidad offline integrada |
| D7 | Visibilidad | ¿Qué estados y latencias acepta el módulo no maestro? | No diseñar proyecciones |
| D8 | Auditoría | ¿Quién consulta, exporta y corrige eventos? | No cerrar permisos ni retención |

## 4 bis. Decisión funcional D1 registrada · 2026-12-08

El responsable funcional confirma este flujo:

1. Toda carga entra por el Panel de Cargas, desde donde se inicia el control y se elige el circuito.
2. Las cargas que no se revisen por disponibilidad de tiempo pueden cerrarse directamente desde el Panel con estado `FINALIZADA_SIN_REVISION`. Este estado no equivale a una verificación.
3. Las cargas seleccionadas para revisión se derivan a Control de Cargas; allí se realizan las comprobaciones y, al concluir satisfactoriamente, se registran como `FINALIZADA_VERIFICADA`.
4. El histórico debe conservar el circuito seguido, el actor, las marcas temporales, el resultado y la evidencia disponible, distinguiendo siempre ambos cierres.
5. No se autoriza doble escritura de una misma transición. El contrato técnico deberá asignar un único propietario a cada transición y reflejar los resultados confirmados en el otro módulo.

**Alcance de las decisiones:** D1 y D2 quedan resueltas funcionalmente: ruta, asignación previa del operario en Panel y comienzo del reloj al asignar/enviar desde Panel. No queda elegido un maestro técnico global ni se aprueba coordinador, RPC, adaptador, migración, sincronización ni publicación. D3 queda resuelto funcionalmente: no hay reasignación; el abandono implica marcar ABANDONADA y cerrar definitivamente, sin reapertura y sin exigir motivos. D4 queda definida en cuanto a titularidad y autoridad: el Panel de Cargas mantiene el catálogo maestro; el administrador del sistema autoriza altas, bajas, modificaciones y correspondencias. Los responsables de módulo pueden solicitar cambios, pero no aprobarlos. La aplicación debe conservar trazabilidad de solicitud, aprobación y aplicación. D5–D8 siguen pendientes.

## 5. Criterios de aceptación antes de implementar

- Diagrama de secuencia aprobado para inicio, cierre, duplicado, conflicto hash/revisión, offline y recuperación.
- Contrato API/RPC versionado con payloads, errores, idempotencia y autorización.
- Mapeo de operarios revisado por responsables, sin ambigüedad.
- Pruebas PostgreSQL aisladas multi-sesión: una sola transición ganadora, rollback de cierre/abandono, UUID duplicado, versión obsoleta y auditoría íntegra.
- Pruebas de navegador con dos identidades y ambos clientes, más escenarios offline/reconexión.
- Plan de migración/compatibilidad y reversión aprobado; ninguna migración se aplica en producción sin autorización separada.
- Evidencia separada para ALMACÉN y TANQUES; no extrapolar resultados entre modalidades.

## 6. Recomendación técnica no vinculante

Mantener el estado actual sin integración hasta resolver la validación de correspondencias de D4, D5–D8 y aprobar el contrato técnico de autoridad por transición. Preferir un único escritor por transición y proyecciones de lectura para el otro cliente; evitar doble escritura. Para el catálogo, las solicitudes pueden originarse en los módulos, pero la autorización final corresponde al administrador del sistema. La opción C solo debe elegirse si los responsables aceptan expresamente el coste de operar un coordinador dedicado.

## 7. Estado

- Estado: D1–D4 · DECISIONES FUNCIONALES ACEPTADAS (D4: autoridad administrativa definida); D5–D8 PENDIENTES.
- Producción: no modificada.
- Supabase productivo: no consultado ni modificado en esta propuesta.
- Próximo paso: abordar D5–D8 y revisar el contrato técnico con los responsables de Panel de Cargas y KONTROLA. Hasta entonces, no crear RPC, migraciones, adaptadores ni sincronización automática.


## Decisión funcional D3 · abandono con cierre · 2026-12-08 22:32:51 Europe/Madrid

El responsable confirma que una carga derivada a Control de Cargas que no pueda completarse debe quedar marcada como `ABANDONADA` y cerrada. No debe permanecer abierta como pendiente. La asignación original del Panel se conserva y no existe reasignación.

Quedan pendientes la posibilidad y reglas de reapertura, así como los motivos obligatorios de abandono/cierre. No se infieren reglas adicionales.


## Decisión funcional D3 · cierre definitivo por abandono · 2026-12-08 22:33:36 Europe/Madrid

El responsable confirma que el cierre de una carga en estado `ABANDONADA` es definitivo: no se permite reabrirla. La decisión se aplica al circuito de Control de Cargas y no altera los cierres diferenciados de D1.


## Decisión funcional D3 · abandono sin motivos obligatorios · 2026-12-08 22:34:33 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Continuidad del mismo checkpoint; no se crea ID nuevo.
- Actuación: registrar la aclaración expresa del responsable: no hace falta dar motivos para abandonar o cerrar una carga.
- Decisión: el cierre por abandono no exige motivo, justificación ni catálogo de causas. La carga derivada que no pueda completarse se marca ABANDONADA y se cierra definitivamente, sin reapertura ni reasignación. Se mantienen los dos resultados diferenciados de D1.
- Estado: D3 RESUELTA FUNCIONALMENTE. D1–D3 aceptadas; D4–D8 pendientes. Solo documentación LAB; sin cambios de aplicación, SQL, RPC, migraciones, datos ni Supabase productivo.
- Evidencia: matriz actualizada en esta rama LAB. No se repiten suites por cambio exclusivamente documental.
- PR #130: abierta y en borrador; sin merge ni publicación. Main y producción intactos.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Checkpoint: se conserva el existente; no se crea ID nuevo.
- Siguiente paso: abordar D4–D8 y revisar el contrato técnico antes de cualquier integración.


## Decisión funcional D4 · catálogo maestro de operarios · 2026-12-08 22:36:12 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Se conserva el checkpoint existente; no se crea ID nuevo.
- Actuación: registrar la confirmación expresa del responsable sobre la titularidad del catálogo maestro.
- Decisión aceptada: el Panel de Cargas es propietario del catálogo maestro de operarios. Control de Cargas consume ese catálogo mediante una correspondencia; no mantiene un catálogo maestro paralelo ni crea identidades independientes.
- Pendiente de D4: quién valida/autoriza las correspondencias y el procedimiento ante altas, bajas o cambios. No inferir esta autoridad ni automatizar emparejamientos.
- Estado: D4 PARCIALMENTE DEFINIDA. D1–D3 aceptadas; D5–D8 pendientes. Solo documentación LAB; sin cambios de aplicación, SQL, RPC, migraciones, datos ni Supabase productivo.
- Evidencia: decisión registrada en matriz y checkpoint; PR #130 sigue OPEN / DRAFT, sin merge ni publicación.
- Hora: 2026-12-08 22:36:12 Europe/Madrid, verificada.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: precisar quién autoriza las correspondencias y su gestión ante cambios del catálogo.


## Decisión funcional D4 · autoridad de correspondencias · 2026-12-08 22:37:37 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Continuidad del mismo encargo y checkpoint; no se crea ID nuevo.
- Actuación: registrar la respuesta expresa del responsable: «Administrador».
- Decisión aceptada: el administrador del sistema autoriza las correspondencias entre el catálogo maestro de operarios, propiedad del Panel de Cargas, y Control de Cargas. Este último no puede crear ni validar correspondencias por iniciativa propia.
- Pendiente dentro de D4: procedimiento operativo para altas, bajas y cambios del catálogo o de las correspondencias. No se infiere automatización ni permisos adicionales.
- Estado: D4 RESUELTA EN TITULARIDAD Y AUTORIDAD; procedimiento de cambios pendiente. D1–D4 aceptadas en su alcance definido; D5–D8 pendientes. Solo documentación LAB; sin cambios de aplicación, SQL, RPC, migraciones, datos ni Supabase productivo.
- Evidencia: matriz y checkpoint existentes actualizados en la rama LAB; PR #130 permanece abierta y en borrador, sin merge ni publicación.
- Hora: 2026-12-08 22:37:37 Europe/Madrid, verificada.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: precisar el procedimiento de gestión de altas, bajas y cambios; después continuar con D5.


## Recomendación aceptada · gobierno del catálogo de operarios · 2026-12-08 22:39:47 Europe/Madrid

- Módulo: 15 · PREPARA ALMACÉN / Panel de Cargas ↔ Control de Cargas.
- Orden matriz: VISURA-15-AUDITORIA-RECUPERACION-001. Distribución: VISURA-00-DIST-F2-001. Continuidad del mismo encargo y checkpoint; no se crea ID nuevo.
- Actuación: registrar la recomendación solicitada por el responsable y su aceptación mediante «Lo que recomiendes».
- Decisión funcional D4: el Panel de Cargas mantiene el catálogo maestro. El administrador del sistema tiene autoridad final para autorizar altas, bajas, modificaciones y correspondencias. Los responsables de módulo pueden solicitar cambios y aportar la justificación operativa, pero no aprobarlos. Control de Cargas consume únicamente el catálogo y las correspondencias autorizados; no mantiene identidades ni catálogo paralelo.
- Control documental recomendado: conservar trazabilidad de solicitud, solicitante, decisión administrativa, fecha de aprobación y aplicación efectiva. No hacer efectivo ningún cambio antes de su autorización. No se implanta aún ningún flujo ni automatización técnica.
- Estado: D4 RESUELTA FUNCIONALMENTE EN TITULARIDAD Y GOBIERNO. D1–D4 aceptadas; D5–D8 pendientes. Solo documentación LAB; sin cambios de aplicación, SQL, RPC, migraciones, datos ni Supabase productivo.
- Evidencia: matriz y checkpoint existentes actualizados en la rama LAB; PR #130 sigue OPEN / DRAFT, sin merge ni publicación.
- Hora: 2026-12-08 22:39:47 Europe/Madrid, verificada.
- Drive: NO SINCRONIZADO (conector deshabilitado por administrador).
- Siguiente paso: abordar D5; mantener cualquier implementación de catálogo/sincronización bloqueada hasta aprobar el contrato técnico.
