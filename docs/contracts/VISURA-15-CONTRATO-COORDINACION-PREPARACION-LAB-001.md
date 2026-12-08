# Contrato LAB de coordinación de preparación · VISURA 15

Estado: PROPUESTA TÉCNICA PARA PRUEBAS AISLADAS. No es autorización de migración ni elección de fuente única de verdad.

## Objetivo y límites
Coordinar la observación de una preparación iniciada desde Panel de Cargas y su reflejo en Control de Cargas sin introducir doble escritura desde los clientes. Se conservan aislados los contratos actuales:
- PRUEBA_3: `visura_p3_cargas`, `visura_p3_operarios`, `visura_p3_comando`.
- KONTROLA: `kontrola_cargas`, `kontrola_preparaciones`, `kontrola_iniciar_preparacion`, `kontrola_finalizar_preparacion`.

Esta especificación solo define invariantes y un simulador de contrato. No ejecuta SQL, no cambia RPC, no altera esquemas ni determina qué sistema será autoridad. La decisión de fuente única de verdad queda pendiente de aprobación expresa.

## Identidad de la carga
Clave candidata compuesta:
1. almacén normalizado;
2. LP exacta;
3. SHA-256 del PDF original;
4. revisión/versionado del documento.

La conciliación se rechaza si falta un componente, si hay diferencias de hash/revisión o si dos cargas distintas reclaman la misma clave. LP aislada no es identificador suficiente.

## Identidad de operario
Se requiere una tabla explícita de correspondencia entre identificadores de ambos dominios, con unicidad en ambos sentidos, vigencia y estado autorizado. No se permite emparejar por nombre libre, coincidencia aproximada ni selección implícita. Correspondencia ausente, duplicada o revocada bloquea la transición.

## Eventos y garantías
Cada intención lleva UUID estable (idempotency key), clave de carga, actor mapeado y versión esperada. Reintentar el mismo UUID y mismo contenido devuelve el resultado original; reutilizarlo con contenido diferente produce conflicto. El servidor deberá asignar la marca temporal autoritativa dentro de la transacción.

Estados conceptuales: PENDIENTE → EN_CURSO → FINALIZADA. Una reasignación/cambio de carga es una transición atómica que cierra la preparación anterior y abre la nueva solo si ambas validaciones pasan. Nunca se reescribe el historial.

## Offline y concurrencia
- La cola local conserva UUID, payload, hash/revisión y orden de creación.
- Offline significa PENDIENTE_DE_SINCRONIZAR, nunca CONFIRMADA.
- Al reconectar se reproduce el mismo UUID; el servidor concilia idempotentemente.
- Versión esperada obsoleta, cambio de hash/revisión, cierre concurrente o dos inicios incompatibles producen conflicto explícito; no se aplica “última escritura gana”.
- La confirmación visible requiere recibo del coordinador/servidor.

## Invariantes de aceptación
1. Clave de documento completa y coincidente.
2. Correspondencia de operario autorizada y biyectiva.
3. UUID idempotente y payload inmutable.
4. Inicio/cierre con reloj servidor y control de versión.
5. Reasignación atómica; nunca dos preparaciones activas para el mismo ámbito si la política aprobada lo prohíbe.
6. Reintento offline no duplica eventos ni tiempos.
7. Historial append-only.
8. Conflictos explícitos y recuperables.
9. Ningún cliente escribe directamente en tablas del otro dominio.
10. Ningún test usa credenciales, datos reales o Supabase productivo.

## Decisiones aún abiertas
- Autoridad del estado operativo y sistema maestro.
- Autoridad de la asignación del operario.
- Política de exclusividad de preparaciones activas por almacén/carga.
- Semántica de pausas, reanudaciones y cierre por abandono.
- Retención y reconciliación de eventos offline.
- Diseño del coordinador transaccional y permisos/RLS.

## Secuencia propuesta
1. Validar este contrato con responsables de ambos módulos.
2. Elegir autoridad y política de conflictos.
3. Probar migración/RPC en PostgreSQL desechable con esquemas simulados.
4. Revisar RLS, permisos, rollback y recuperación.
5. Solo tras autorización específica, preparar integración en entorno controlado.
6. Publicación productiva requiere autorización independiente.

Checkpoint existente: VISURA-15-CP-REDISENO-PROPUESTA2-20261207-001. No crear un ID paralelo para esta continuidad.
