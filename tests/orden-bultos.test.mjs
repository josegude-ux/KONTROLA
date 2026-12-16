import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bultosDe,ordenPorBultos} from "../src/orden-bultos.mjs";
test("ordena de más a menos bultos totales, no por referencias",()=>{
 const cargas=[
  {id:"LP-1",refs:40,declaredTotal:120},
  {id:"LP-2",refs:5,declaredTotal:310},
  {id:"LP-3",refs:12,actualTotal:200},
  {id:"LP-4",refs:30},
  {id:"LP-5",refs:1,declaredTotal:310},
 ];
 assert.deepEqual([...cargas].sort(ordenPorBultos).map(c=>c.id),["LP-2","LP-5","LP-3","LP-1","LP-4"]);
 assert.equal(bultosDe({declaredTotal:null,actualTotal:7}),7);
 assert.equal(bultosDe({}),null);
});
test("impresión de cargas y matrículas usan el orden por bultos y apodos",()=>{
 const s=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
 assert.ok(s.includes("visibles.has(r.id)).sort(ordenPorBultos)"));
 assert.ok(s.includes("const rows=[...byDate.get(date)].sort(ordenPorBultos);"));
 assert.ok(s.includes("html(apodoRepartidor(driverOf(r)))"));
 assert.ok(s.includes('<th class="n">Bultos</th>'));
});
