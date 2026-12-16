import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {diaDeTrabajo,diaDeCarga,esDelDia,filaPreparacion,estadoTarjeta} from "../src/control-cargas-preparacion.mjs";

const ui=readFileSync(new URL("../src/control-cargas-checklist-ui.mjs",import.meta.url),"utf8");
const app=readFileSync(new URL("../src/app.mjs",import.meta.url),"utf8");
const css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");

test("Día de trabajo: siguiente laborable, igual que el botón Hoy del panel",()=>{
 assert.equal(diaDeTrabajo(new Date(2026,11,16,19,0)),"2026-12-17"); // miércoles → jueves
 assert.equal(diaDeTrabajo(new Date(2026,11,18,10,0)),"2026-12-21"); // viernes → lunes
 assert.equal(diaDeTrabajo(new Date(2026,11,19,10,0)),"2026-12-21"); // sábado → lunes
});
test("Fecha de la hoja en sus formatos habituales",()=>{
 assert.equal(diaDeCarga({date:"17/12/2026"}),"2026-12-17");
 assert.equal(diaDeCarga({date:"17/12/26"}),"2026-12-17");
 assert.equal(diaDeCarga({date:"2026-12-17"}),"2026-12-17");
 assert.equal(diaDeCarga({date:""}),"");
 assert.ok(esDelDia({date:"17/12/2026"},"2026-12-17"));
 assert.ok(!esDelDia({date:"15/12/2026"},"2026-12-17"));
});
test("Carga asignada en el panel → Iniciada mientras no empiece la verificación",()=>{
 assert.equal(estadoTarjeta("pendiente",{estado:"en_preparacion"}),"iniciada");
 assert.equal(estadoTarjeta("pendiente",{estado:"finalizada"}),"controlada");
 assert.equal(estadoTarjeta("pendiente",{estado:"sin_iniciar"}),"pendiente");
 assert.equal(estadoTarjeta("pendiente",null),"pendiente");
 assert.equal(estadoTarjeta("en-proceso",{estado:"en_preparacion"}),"en-proceso");
 assert.equal(estadoTarjeta("finalizada",{estado:"en_preparacion"}),"finalizada");
});
test("Fila compartida: misma huella de PDF; si no, la más avanzada",()=>{
 const filas=[{codigo:"LP26-1",pdf_hash:"a",estado:"sin_iniciar"},{codigo:"LP26-1",pdf_hash:"b",estado:"en_preparacion"},{codigo:"LP26-2",pdf_hash:"c",estado:"finalizada"}];
 assert.equal(filaPreparacion(filas,{id:"LP26-1",pdfHash:"a"}).estado,"sin_iniciar");
 assert.equal(filaPreparacion(filas,{id:"LP26-1"}).estado,"en_preparacion");
 assert.equal(filaPreparacion(filas,{id:"LP26-9"}),null);
});
test("Control de Cargas: solo cargas del día, con acceso a todas; sin escrituras nuevas",()=>{
 assert.match(ui,/esDelDia\(load,dia\)/);
 assert.match(ui,/id="ccVerTodas"/);
 assert.match(ui,/Ver todas las cargas/);
 assert.doesNotMatch(ui,/client\.rpc\(|createClient\(|visura_p3_comando/);
 assert.match(app,/from\("visura_p3_cargas"\)\.select\("codigo,pdf_hash,estado,operario_nombre"\)/);
 assert.doesNotMatch(app,/visura_p3_cargas"\)\.(update|insert|delete|upsert)/);
 for(const value of ["iniciada","controlada"])assert.ok(css.includes("cc-load-card--"+value));
 assert.ok(sw.includes('"./src/control-cargas-preparacion.mjs"'));
});
test("Orden: iniciadas arriba, luego en proceso, pendientes y al final las terminadas",async()=>{
 const {ordenarPorEstado}=await import("../src/control-cargas-preparacion.mjs");
 const estados={A:"pendiente",B:"finalizada",C:"iniciada",D:"en-proceso",E:"iniciada",F:"controlada"};
 const orden=ordenarPorEstado(Object.keys(estados).map(id=>({id})),l=>estados[l.id]).map(l=>l.id);
 assert.deepEqual(orden,["C","E","D","A","F","B"]);
 assert.match(ui,/ordenarPorEstado\(/);
});
