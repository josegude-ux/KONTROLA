import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const html=read("index.html"),app=read("src/app.mjs"),css=read("styles.css");
const r7=read("lab/visura-prepara-impresion-r7.html"),admin=read("src/admin.mjs");

test("Preparación abre PRUEBA_3 R5 como ruta principal y conserva la anterior",()=>{
 assert.match(html,/id="preparacionCargas"[\s\S]*?PRUEBA_3 R5/);
 assert.match(html,/id="preparacionCargasLegacy"/);
 assert.match(html,/id="preparacionR5View" class="view" hidden/);
 assert.match(html,/id="preparacionR5Frame"/);
 assert.match(app,/\$\("preparacionCargas"\)\.addEventListener\("click",\(\)=>\{void openR5Print\(\);\}\)/);
 assert.match(app,/\$\("preparacionCargasLegacy"\)\.addEventListener\("click",\(\)=>\{void openPrueba3Cargas\("preparacionMenuView"\);\}\)/);
 assert.match(app,/\$\("backFromPreparacionR5"\)\.addEventListener\("click",\(\)=>switchView\("preparacionMenuView"\)\)/);
});

test("R5 reutiliza el mismo ámbito usuario+almacén del motor R7 de Administración",()=>{
 assert.match(app,/new TextEncoder\(\)\.encode\("visura-prepara-r7:"\+accountId\+":"\+warehouse\)/);
 assert.match(admin,/new TextEncoder\(\)\.encode\("visura-prepara-r7:"\+current\+":"\+warehouse\)/);
 assert.match(app,/frame\.src="\.\/lab\/visura-prepara-impresion-r7\.html\?visura_scope="\+scope/);
 assert.match(app,/frame\.dataset\.accountId=accountId;frame\.dataset\.warehouse=warehouse/);
 assert.match(r7,/KEY='visura_prepara_r7_cargas_'\+VISURA_SCOPE/);
 assert.match(r7,/DB_NAME='visura_prepara_r7_originales_'\+VISURA_SCOPE/);
 assert.doesNotMatch(r7,/const KEY='control_cargas_prueba_integrada_2'/);
});

test("la vista R5 solo usa almacenamiento local y no llama a escrituras empresariales",()=>{
 const start=app.indexOf("async function openR5Print()");
 const end=app.indexOf("async function openChecklist()",start);
 assert.ok(start>=0&&end>start,"No se encuentra el controlador R5 aislado");
 const route=app.slice(start,end);
 assert.doesNotMatch(route,/client\.rpc|client\.storage|\.insert\(|\.update\(|\.upsert\(|\.delete\(/);
 assert.match(html,/no hay sincronización entre equipos ni escrituras en Business Central o Supabase/i);
 assert.match(r7,/window\.__VISURA_LAB_R5_PRINT__/);
});

test("el cierre de sesión descarga el iframe R5 sin borrar los datos locales",()=>{
 assert.match(app,/const r5Frame=\$\("preparacionR5Frame"\);if\(r5Frame\)\{r5Frame\.src="about:blank";delete r5Frame\.dataset\.scope;delete r5Frame\.dataset\.accountId;delete r5Frame\.dataset\.warehouse;\}/);
 assert.match(app,/frame\.dataset\.accountId!==user\?\.id/);
 assert.match(app,/frame\.dataset\.warehouse!==selectedWarehouse/);
 assert.match(app,/new Set\(codes\)\.size!==codes\.length/);
 assert.match(app,/const r5Status=\$\("preparacionR5Status"\)/);
 assert.doesNotMatch(app,/localStorage\.removeItem\("visura_prepara_r7_cargas_/);
});

test("el motor integrado conserva el circuito de impresión PRUEBA_3 R5",()=>{
 assert.match(r7,/function coldLoad\(pages, fileName\)/);
 assert.match(r7,/function reportHTML\(loads,destination,date\)/);
 assert.match(r7,/function planCombined\(picked\)/);
 assert.match(r7,/function coldFragment\(\{loads,destination,date\}\)/);
 assert.match(r7,/location==='ZFRIO'&&p\.qty>0/);
 assert.match(r7,/p\.unit==='BARRIL'&&p\.qty>0&&p\.location!=='ZFRIO'/);
 assert.match(r7,/destination==='FERROL'\?table\('BARRILES','barrels',true\)/);
 assert.match(r7,/@page cold\{size:A4 landscape/);
 assert.match(r7,/function planHojasFrioCoruna\(plan\)/);
 assert.match(r7,/function htmlHojaFrioCoruna\(hoja\)/);
 assert.match(r7,/id="generateAll"/);
 assert.match(r7,/id="printSelected"/);
 assert.match(r7,/Imprimir \/ Guardar TODO en PDF/);
 assert.match(r7,/function printDocument\(content\)/);
 assert.match(r7,/Conjunto preparado y .* LP registradas/);
 assert.match(r7,/hojas individuales/);
 assert.ok(r7.includes("'FRÍO '+r.destination+': '+r.loads.reduce((n,l)=>n+l.cold.length,0)+' líneas'"));
 assert.match(r7,/function registrarListadosGenerados\(cargas\)/);
});

test("el contenedor R5 se adapta a móvil y escritorio",()=>{
 assert.match(css,/#preparacionR5Frame\{display:block;width:100%/);
 assert.match(css,/@media\(max-width:700px\)\{#preparacionR5Frame/);
});
