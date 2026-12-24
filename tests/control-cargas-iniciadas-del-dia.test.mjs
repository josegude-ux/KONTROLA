import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {diaDeTrabajo,diaDeCarga,esDelDia,filaPreparacion,estadoTarjeta} from "../src/control-cargas-preparacion.mjs";

const ui=readFileSync(new URL("../src/control-cargas-checklist-ui.mjs",import.meta.url),"utf8");
const app=readFileSync(new URL("../src/app.mjs",import.meta.url),"utf8");
const css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");

test("Día de trabajo: siguiente laborable; cambia a las 12:00 por el turno de noche",()=>{
 // El panel usa el mismo cálculo, con sus cargas; no tiene una copia propia.
 assert.match(readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8"),/function diaDeTrabajo\(\)\{return calcularDiaDeTrabajo\(new Date\(\),loads\);\}/);
 assert.equal(diaDeTrabajo(new Date(2026,11,16,19,0)),"2026-12-17"); // miércoles tarde → jueves
 // Turno de noche: pasada la medianoche se siguen viendo las del jueves hasta las 12:00.
 assert.equal(diaDeTrabajo(new Date(2026,11,17,0,5)),"2026-12-17");
 assert.equal(diaDeTrabajo(new Date(2026,11,17,11,59)),"2026-12-17");
 assert.equal(diaDeTrabajo(new Date(2026,11,17,12,0)),"2026-12-18");
 assert.equal(diaDeTrabajo(new Date(2026,11,18,13,0)),"2026-12-21"); // viernes tarde → lunes
 assert.equal(diaDeTrabajo(new Date(2026,11,19,10,0)),"2026-12-21"); // sábado → lunes
 assert.equal(diaDeTrabajo(new Date(2026,11,21,8,0)),"2026-12-21"); // lunes mañana → lunes
});
test("Día de trabajo: salta los festivos y se corrige con las cargas que hay",()=>{
 const dia=(a,m,d,h,...fechas)=>diaDeTrabajo(new Date(a,m-1,d,h),fechas.map(date=>({date})));
 assert.equal(dia(2026,12,24,17),"2026-12-28"); // Nochebuena → lunes 28 (25 festivo, 26 y 27 fin de semana)
 assert.equal(dia(2026,12,24,17,"24/12/2026","28/12/2026"),"2026-12-28");
 assert.equal(dia(2026,12,24,11),"2026-12-24");
 assert.equal(dia(2026,12,25,9),"2026-12-28");
 assert.equal(dia(2026,12,28,9),"2026-12-28");
 assert.equal(dia(2026,12,28,13),"2026-12-29");
 assert.equal(dia(2026,12,31,17),"2027-01-04");
 assert.equal(dia(2027,1,5,17),"2027-01-07");
 assert.equal(dia(2027,3,24,17),"2027-03-29"); // Jueves y Viernes Santo
 assert.equal(dia(2027,3,18,17),"2027-03-22");
 // Un festivo que se trabaja: hay cargas con esa fecha.
 assert.equal(dia(2026,12,24,17,"25/12/2026","28/12/2026"),"2026-12-25");
 // Festivo local (no está en el calendario): sin cargas ese día y sí al siguiente.
 assert.equal(dia(2027,2,8,17,"10/02/2027"),"2027-02-10");
 assert.equal(dia(2027,2,8,17,"09/02/2027","10/02/2027"),"2027-02-09");
 assert.equal(dia(2027,2,8,17,"08/02/2027","20/02/2027"),"2027-02-09");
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
 assert.match(app,/from\("visura_p3_cargas"\)\.select\("codigo,pdf_hash,estado,operario_id,operario_nombre"\)/);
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
test("Dos sentidos: empezar en Control de Cargas inicia la carga en el panel, sin tocar las ya asignadas",async()=>{
 const {crearInicioPanel,necesitaOperario,datosCarga}=await import("../src/control-cargas-iniciar-panel.mjs");
 assert.equal(necesitaOperario(null),true);
 assert.equal(necesitaOperario({estado:"sin_iniciar"}),true);
 assert.equal(necesitaOperario({estado:"en_preparacion"}),false);
 assert.equal(necesitaOperario({estado:"finalizada"}),false);
 assert.deepEqual(datosCarga({weight:"120.5",visits:3,refs:"x",route:"R1",plate:"1234ABC"}),{peso:120.5,visitas:3,referencias:null,ruta:"R1",matricula:"1234ABC"});
 // Carga ya asignada a otro operario: se abre sin preguntar ni llamar al servidor.
 let llamadas=0;
 const client={from(){llamadas++;throw Error("no debe consultar");},rpc(){llamadas++;throw Error("no debe escribir");}};
 const iniciar=crearInicioPanel({client,avisar:()=>{}});
 assert.equal(await iniciar({id:"LP26-1",pdfHash:"a".repeat(64)},{estado:"en_preparacion",operario_nombre:"OTRO"}),true);
 assert.equal(llamadas,0);
 // Sin huella de PDF: se abre igualmente, sin escribir.
 assert.equal(await iniciar({id:"LP26-1"},null),true);
 assert.equal(llamadas,0);
 const ui2=readFileSync(new URL("../src/control-cargas-iniciar-panel.mjs",import.meta.url),"utf8");
 assert.match(ui2,/client\.rpc\("visura_p3_comando"/);
 assert.match(ui2,/Solo consultar/);
 assert.match(ui,/button\.dataset\.state!=="pendiente"/);
 assert.ok(sw.includes('"./src/control-cargas-iniciar-panel.mjs"'));
});
test("Tarjeta: muestra el destino operativo (Coruña/Ferrol) en lugar de «Sin ruta»",()=>{
 assert.match(ui,/operatingP3Route\(load\)\|\|load\.route\|\|load\.ruta\|\|"Sin destino"/);
});
test("Buscador de artículos: nombre, código o ubicación; sin tildes ni mayúsculas; varias palabras",async()=>{
 const {articuloCoincide}=await import("../src/control-cargas-checklist-ui.mjs");
 const p={description:"Mahou Clásica Lata 33cl",sku:"10234",location:"A12-03"};
 assert.ok(articuloCoincide(p,"clasica"));
 assert.ok(articuloCoincide(p,"MAHOU lata"));
 assert.ok(articuloCoincide(p,"1023"));
 assert.ok(articuloCoincide(p,"a12"));
 assert.ok(!articuloCoincide(p,"alhambra"));
 assert.ok(articuloCoincide(p,"  "));
 assert.match(ui,/id="ccArticulo"/);
 assert.match(ui,/Buscar artículo/);
});
test("Filtro Coruña / Ferrol en la lista de cargas, Coruña por defecto",()=>{
 assert.match(ui,/destino="CORUÑA"/);
 assert.match(ui,/data-destino="/);
 assert.match(ui,/operatingP3Route\(load\)===destino/);
 assert.ok(css.includes(".cc-destino"));
});
test("Uno a uno: la descripción va primero y en grande; ubicación y código, secundarios",()=>{
 const i=ui.indexOf('cc-single-description'),j=ui.indexOf('class="cc-single-location"');
 assert.ok(i>0&&j>i,"la descripción va antes que la ubicación");
 assert.match(css,/\.cc-single-description\{font-size:clamp\(26px,7\.2vw,38px\);font-weight:900/);
 assert.match(css,/\.cc-single-location\{font-size:clamp\(15px,4vw,18px\)/);
});

test("0.3.95: pestañas «Verificación de cargas» (día de trabajo) e «Incidencias de cargas» (fecha de hoy)",async()=>{
 const {fechaHoy}=await import("../src/control-cargas-preparacion.mjs");
 const t=new Date("2026-12-17T14:00:00Z");
 assert.equal(fechaHoy(t),"2026-12-17");
 assert.equal(diaDeTrabajo(t),"2026-12-18");
 assert.equal(fechaHoy(new Date("2026-12-17T23:30:00Z")),"2026-12-18"); // medianoche en Madrid
 assert.match(ui,/Verificación de cargas/);
 assert.match(ui,/Incidencias de cargas/);
 assert.match(ui,/diaPrep=diaDeTrabajo\(new Date\(\),loads\),dia=reparto\?fechaHoy\(\):diaPrep/);
 assert.match(sw,/0395-vuelta-reparto/);
});

test("0.3.95: en «Incidencias de cargas» la tarjeta no abre la verificación",()=>{
 assert.match(ui,/reparto\?'<div class="cc-load-card cc-load-card--solo/);
 assert.match(ui,/reparto\?'<\/div>':'<span class="cc-load-arrow"/);
 assert.match(css,/\.cc-load-card--solo\{/);
});
