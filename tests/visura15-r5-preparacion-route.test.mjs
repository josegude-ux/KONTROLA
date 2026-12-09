import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const html=read("index.html"),app=read("src/app.mjs"),css=read("styles.css");
const r5=read("lab/visura-prepara-impresion-r5.html"),admin=read("src/admin.mjs");

test("Preparación abre la fuente original PRUEBA_3 R5 y conserva la P3 anterior",()=>{
 assert.match(html,/id="preparacionCargas"[\s\S]*?PRUEBA_3 R5/);
 assert.match(html,/id="preparacionCargasLegacy"/);
 assert.match(html,/id="preparacionR5View" class="view" hidden/);
 assert.match(html,/id="preparacionR5Frame"/);
 assert.match(app,/\$\("preparacionCargas"\)\.addEventListener\("click",\(\)=>\{void openR5Print\(\);\}\)/);
 assert.match(app,/\$\("preparacionCargasLegacy"\)\.addEventListener\("click",\(\)=>\{void openPrueba3Cargas\("preparacionMenuView"\);\}\)/);
 assert.match(app,/\$\("backFromPreparacionR5"\)\.addEventListener\("click",\(\)=>switchView\("preparacionMenuView"\)\)/);
});

test("R5 se integra con scope por usuario+almacén, sin tocar su lógica operativa",()=>{
 assert.match(app,/new TextEncoder\(\)\.encode\("visura-prepara-r7:"\+accountId\+":"\+warehouse\)/);
 assert.match(admin,/new TextEncoder\(\)\.encode\("visura-prepara-r7:"\+current\+":"\+warehouse\)/);
 assert.match(app,/frame\.src="\.\/lab\/visura-prepara-impresion-r5\.html\?visura_scope="\+scope/);
 assert.match(r5,/const KEY='control_cargas_prueba_integrada_2_'\+VISURA_SCOPE/);
 assert.match(r5,/const OPKEY='control_cargas_operarios_prueba_2_'\+VISURA_SCOPE/);
 assert.match(r5,/const DB_NAME='control_cargas_originales_prueba_integrada_2_'\+VISURA_SCOPE/);
});

test("el motor integrado conserva las funciones originales de R5 y no incorpora el circuito extra R7",()=>{
 for(const marker of [
  "function parseDocumentPages(","function coldLoad(","function reportHTML(","function planCombined(","function coldFragment(","function printDocument(","function printPrepared("
 ]) assert.ok(r5.includes(marker),"Falta función original: "+marker);
 assert.match(r5,/location==='ZFRIO'&&p\.qty>0/);
 assert.match(r5,/p\.unit==='BARRIL'&&p\.qty>0&&p\.location!=='ZFRIO'/);
 assert.match(r5,/destination==='FERROL'\?table\('BARRILES','barrels',true\)/);
 assert.match(r5,/@page cold\{size:A4 landscape/);
 assert.doesNotMatch(r5,/function planHojasFrioCoruna\(/);
 assert.doesNotMatch(r5,/function htmlHojaFrioCoruna\(/);
 assert.doesNotMatch(r5,/DÚPLEX LAB R4/);
});

test("la integración solo añade aislamiento local y no escrituras empresariales",()=>{
 const start=app.indexOf("async function openR5Print()");
 const end=app.indexOf("async function openChecklist()",start);
 assert.ok(start>=0&&end>start,"No se encuentra el controlador R5 aislado");
 const route=app.slice(start,end);
 assert.doesNotMatch(route,/client\.rpc|client\.storage|\.insert\(|\.update\(|\.upsert\(|\.delete\(/);
 assert.match(html,/no hay sincronización entre equipos ni escrituras en Business Central o Supabase/i);
});

test("el cierre de sesión descarga el iframe R5 sin borrar los datos locales",()=>{
 assert.match(app,/const r5Frame=\$\("preparacionR5Frame"\);if\(r5Frame\)\{r5Frame\.src="about:blank";delete r5Frame\.dataset\.scope;delete r5Frame\.dataset\.accountId;delete r5Frame\.dataset\.warehouse;\}/);
 assert.match(app,/frame\.dataset\.accountId=accountId;frame\.dataset\.warehouse=warehouse/);
 assert.match(app,/user\?\.id!==accountId\|\|selectedWarehouse!==warehouse/);
 assert.doesNotMatch(app,/visura:r7:listados-generados/);
 assert.doesNotMatch(app,/localStorage\.removeItem\("control_cargas_prueba_integrada_2_/);
});

test("el contenedor R5 se adapta a móvil y escritorio",()=>{
 assert.match(css,/#preparacionR5Frame\{display:block;width:100%/);
 assert.match(css,/@media\(max-width:700px\)\{#preparacionR5Frame/);
});
