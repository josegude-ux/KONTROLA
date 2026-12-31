#!/usr/bin/env bash
set -euo pipefail

DB="${KONTROLA_TEST_DB:-kontrola_test}"

# Prueba DESTRUCTIVA: impedir eliminar una base con nombre ajeno a las pruebas.
case "$DB" in
  kontrola_test|kontrola_test_*) ;;
  *)
    echo "ERROR: test:db solo puede recrear bases llamadas kontrola_test o kontrola_test_*." >&2
    exit 2
    ;;
esac

# Prohibir conectar este script a un servidor remoto mediante PGHOST.
# Las pruebas deben ejecutarse en PostgreSQL local o en el servicio temporal de CI.
if [[ -n "${PGHOST:-}" && "${PGHOST}" != "localhost" && "${PGHOST}" != "127.0.0.1" && "${PGHOST}" != "::1" ]]; then
  echo "ERROR: test:db no permite PGHOST remoto. Ejecuta sobre PostgreSQL aislado local." >&2
  exit 2
fi
if [[ -n "${PGHOST:-}" ]]; then
  DROPDB=(dropdb --if-exists "$DB")
  CREATEDB=(createdb "$DB")
  PSQL=(psql -v ON_ERROR_STOP=1 -d "$DB")
else
  DROPDB=(sudo -u postgres dropdb --if-exists "$DB")
  CREATEDB=(sudo -u postgres createdb "$DB")
  PSQL=(sudo -u postgres psql -v ON_ERROR_STOP=1 -d "$DB")
fi

"${DROPDB[@]}"
"${CREATEDB[@]}"
"${PSQL[@]}" -f tests/integration/bootstrap.sql >/tmp/kontrola-bootstrap.log
: >/tmp/kontrola-migrations.log
for migration in supabase/migrations/*.sql;do
  "${PSQL[@]}" -f "$migration" >>/tmp/kontrola-migrations.log
done
"${PSQL[@]}" -f tests/integration/workflow.sql >/tmp/kontrola-workflow.log
"${PSQL[@]}" -f tests/integration/revisions.sql >/tmp/kontrola-revisions.log
"${PSQL[@]}" -f tests/integration/operator-stats.sql >/tmp/kontrola-operator-stats.log
"${PSQL[@]}" -f tests/integration/ajustes.sql >/tmp/kontrola-ajustes.log
"${PSQL[@]}" -f tests/integration/incidencias.sql >/tmp/kontrola-incidencias.log
"${PSQL[@]}" -f tests/integration/impresiones.sql >/tmp/kontrola-impresiones.log
"${PSQL[@]}" -f tests/integration/verificacion.sql >/tmp/kontrola-verificacion.log
"${PSQL[@]}" -f tests/integration/ficha-articulo.sql >/tmp/kontrola-ficha-articulo.log
"${PSQL[@]}" -f tests/integration/cabeceras.sql >/tmp/kontrola-cabeceras.log
"${PSQL[@]}" -f tests/integration/errores.sql >/tmp/kontrola-errores.log
"${PSQL[@]}" -f tests/integration/fotos.sql >/tmp/kontrola-fotos.log
"${PSQL[@]}" -f tests/integration/lacteos.sql >/tmp/kontrola-lacteos.log
"${PSQL[@]}" -f tests/integration/facturas.sql >/tmp/kontrola-facturas.log
"${PSQL[@]}" -f tests/integration/muelle.sql >/tmp/kontrola-muelle.log
"${PSQL[@]}" -f tests/integration/nombres.sql >/tmp/kontrola-nombres.log
"${PSQL[@]}" -f tests/integration/pedidos.sql >/tmp/kontrola-pedidos.log
tests/integration/concurrency.sh "$DB"
grep -q "KONTROLA_INTEGRATION_OK" /tmp/kontrola-workflow.log
grep -q "KONTROLA_REVISION_OK" /tmp/kontrola-revisions.log
grep -q "KONTROLA_OPERATOR_STATS_OK" /tmp/kontrola-operator-stats.log
grep -q "VISURA_P3_AJUSTES_OK" /tmp/kontrola-ajustes.log
grep -q "VISURA_INCIDENCIAS_OK" /tmp/kontrola-incidencias.log
grep -q "VISURA_P3_IMPRESIONES_OK" /tmp/kontrola-impresiones.log
grep -q "VISURA_P3_VERIFICACION_OK" /tmp/kontrola-verificacion.log
grep -q "VISURA_FICHA_ARTICULO_OK" /tmp/kontrola-ficha-articulo.log
grep -q "VISURA_P3_CABECERAS_OK" /tmp/kontrola-cabeceras.log
grep -q "VISURA_P3_ERRORES_OK" /tmp/kontrola-errores.log
grep -q "VISURA_P3_FOTOS_OK" /tmp/kontrola-fotos.log
grep -q "VISURA_LACTEOS_OK" /tmp/kontrola-lacteos.log
grep -q "VISURA_FACTURAS_OK" /tmp/kontrola-facturas.log
grep -q "VISURA_MUELLE_OK" /tmp/kontrola-muelle.log
grep -q "VISURA_NOMBRES_OK" /tmp/kontrola-nombres.log
grep -q "VISURA_PEDIDOS_OK" /tmp/kontrola-pedidos.log
# Propuesta de archivo: ejecutar SOLO en base aislada tras las pruebas principales.
"${PSQL[@]}" -f tests/integration/archive.sql >/tmp/kontrola-archivo.log
grep -q "KONTROLA_ARCHIVE_OK" /tmp/kontrola-archivo.log
echo "KONTROLA_DATABASE_OK migrations=$(ls supabase/migrations/*.sql | wc -l | tr -d ' ') workflow=passed revisions=passed stats=passed ajustes=passed incidencias=passed impresiones=passed verificacion=passed ficha=passed cabeceras=passed errores=passed fotos=passed lacteos=passed facturas=passed muelle=passed nombres=passed pedidos=passed concurrency=passed archive=passed"
