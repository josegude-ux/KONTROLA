import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const panel=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");

test("El panel no puede vaciar todas las cargas ni todos los PDF",()=>{
 assert.doesNotMatch(panel,/borrarTodosOriginales|loads=\[\];/);
 assert.match(panel,/id="clear" type="button" disabled>Eliminar marcadas \(0\)/);
 assert.match(panel,/const ids=cargasParaEliminar\(\)/);
});
