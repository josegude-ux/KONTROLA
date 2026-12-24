import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("PRUEBA_3 reemplaza el panel y conserva las seis funciones anteriores",()=>{
 const html=read("index.html");
 assert.equal((html.match(/id="cargasMenuView"/g)||[]).length,1);
 for(const id of ["prueba3Frame","prueba3Fullscreen","cargasFlujosLegacy","cargasConsultar","cargasPreparar","cargasVerificar","cargasHistorial","cargasImportar","cargasAdministrar"])
   assert.ok(html.includes('id="'+id+'"'),id);
});
test("PRUEBA_3 se abre desde Preparación y Control de Cargas usa checklist",()=>{
 const app=read("src/app.mjs");
 assert.ok(app.includes('$("openReview").addEventListener("click",()=>{void openChecklist();});'));
 assert.ok(app.includes('$("preparacionCargas").addEventListener("click",()=>{void openPrueba3Cargas("preparacionMenuView");});'));
 assert.ok(read("index.html").includes('id="controlChecklistRoot"'));
 assert.ok(app.includes('$("openCargas").addEventListener("click",()=>{void openPrueba3Cargas();});'));
 assert.ok(app.includes('$("cargasFlujosLegacy").addEventListener("click",()=>openControlFlujos());'));
 assert.ok(app.includes('function openControlRecepcion()'));
 assert.ok(app.includes('cargasFrame.src="about:blank"'));
});
test("PRUEBA_3 mantiene frío y separa persistencia por usuario",()=>{
 const source=read("control-cargas-prueba3.html");
 assert.ok(source.includes("Hojas de carga · VISURA PREPARA"));
 assert.ok(!source.includes("cdnjs.cloudflare.com"),"PDF.js local, sin CDN externo");
 assert.ok(source.includes("import('./vendor/pdf.min.mjs')"));
 assert.ok(source.includes("FRÍO"));
 assert.ok(source.includes("if(!VISURA_SCOPE)"));
 for(const k of ["control_cargas_originales_prueba_integrada_2","control_cargas_prueba_integrada_2","control_cargas_operarios_prueba_2"])
   assert.ok(source.includes(k+"'"+ "+VISURA_SCOPE"),k);
});
test("Versión 0.3.140 y módulo incluidos en GitHub Pages",()=>{
 assert.equal(JSON.parse(read("version.json")).version,"0.3.140");
 assert.equal(JSON.parse(read("package.json")).version,"0.3.140");
 assert.ok(read("src/config.mjs").includes('APP_VERSION="0.3.140"'));
 assert.ok(read("sw.js").includes('"./control-cargas-prueba3.html"'));
 assert.ok(read(".github/workflows/pages.yml").includes("cp index.html styles.css manifest.webmanifest sw.js version.json control-cargas-prueba3.html dist/"));
});
test("Contadores del panel cuentan solo el día elegido y no borran cargas",()=>{
 const source=read("control-cargas-prueba3.html");
 assert.ok(source.includes("const enDia=diaContadores?loads.filter(r=>dayOf(r)===diaContadores):loads;"));
 assert.ok(source.includes("$('nLoads').textContent=enDia.length;"));
 assert.ok(source.includes("remoteP3Filtered(p3Controller?.remoteRows()||[],{day:diaContadores,route:''})"));
 assert.ok(!/loads\s*=\s*loads\.filter\([^)]*dayOf/.test(source),"no se recortan las cargas guardadas");
});
test("Filtro «Sin imprimir» en el panel de cargas (0.3.100)",()=>{
 const source=read("control-cargas-prueba3.html");
 assert.ok(source.includes('id="filterUnprinted"'),"botón en la fila de filtros");
 assert.ok(source.includes("(!soloSinImprimir||sinImprimir(r))"),"se suma al filtro de estado, también para imprimir y marcar visibles");
 assert.ok(source.includes("function sinImprimir(r){return !impresionDe("),"usa la misma marca «Impresa» de la tarjeta");
 assert.ok(source.includes("soloSinImprimir=!soloSinImprimir"),"se enciende y apaga");
});
test("Frío del día se imprime aparte de la preparación (0.3.101)",()=>{
 const source=read("control-cargas-prueba3.html");
 assert.ok(source.includes('id="printCold"'),"botón Frío del día");
 assert.ok(source.includes("$('printCold').addEventListener('click',()=>generarConjunto('frio'));"));
 assert.ok(source.includes("if(soloFrio)plan={...plan,preparation:[]};else plan={...plan,reports:[]};"),"preparación sin frío y frío sin preparación");
 assert.ok(source.includes("function cargasDelDiaYRuta(){const ruta=$('dailyRoute').value;if(!ruta)return [];return dailyRows(loads,{day:$('dailyDate').value})"),"frío de todo el día y ruta, sin depender de la selección");
 assert.ok(source.includes("ultimasImpresas=plan.preparation.map(r=>r.id)"),"el frío no marca cargas como impresas");
});
test("Frío del día se actualiza con el servidor antes de imprimir (0.3.104)",()=>{
 const source=read("control-cargas-prueba3.html");
 assert.ok(source.includes("if(soloFrio&&!await actualizarAntesDelFrio())return;"));
 assert.ok(source.includes("res=await panelSync.sincronizar()"));
});
test("Cruz para borrar lo escrito en Buscar carga (0.3.105)",()=>{
 const source=read("control-cargas-prueba3.html");
 assert.ok(source.includes('id="loadSearchClear"'));
 assert.ok(source.includes("$('loadSearchClear').addEventListener('click',()=>{$('loadSearch').value='';"));
});
