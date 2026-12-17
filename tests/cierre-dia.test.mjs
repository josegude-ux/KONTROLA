import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resumenCierre,estadoControl,inicioTurno,cierreHTML} from "../src/cierre-dia.mjs";

const cargas=[
 {codigo:"LP26-23001",repartidor:"MANU",matricula:"1234ABC",peso:3000},
 {codigo:"LP26-23002",repartidor:"LEO",peso:2000},
 {codigo:"LP26-23003",repartidor:"PACO",peso:1000},
 {codigo:"LP26-23004",repartidor:"RAÚL",peso:500},
 {codigo:"LP26-23001",repartidor:"duplicada"},
];
const servidor={
 cargas:[{codigo:"LP26-23001",estado:"finalizada",operario_nombre:"Iván"},{codigo:"LP26-23002",estado:"finalizada",operario_nombre:"Pablo"},{codigo:"LP26-23003",estado:"en_preparacion",operario_nombre:"Iván"}],
 cierres:[{codigo:"LP26-23001",incidencias_aceptadas:false,actor_nombre:"Jose",en:"2026-12-17T00:10:00Z"},{codigo:"LP26-23002",incidencias_aceptadas:true,actor_nombre:"Jose",en:"2026-12-17T00:20:00Z"}],
 lineas:[{codigo:"LP26-23002",estado:"incident"},{codigo:"LP26-23002",estado:"ok"}],
 incidencias:[{codigo:"LP26-22900",tipo:"falta",producto_descripcion:"MAHOU CLÁSICA 1/3",producto_sku:"1001",cantidad:2,unidad:"caja",anotado_nombre:"Jose",anotado_en:"2026-12-16T13:00:00Z",estado:"pendiente"}],
 impresas:new Map([["LP26-23001",{veces:1}],["LP26-23002",{veces:2}]]),
};
const cotejo={archivo:"20261216C.xlsx",faltanMeter:[{codigo:"LP26-23590",repartidor:"X",camion:"FR01"},{codigo:"LP26-23588",repartidor:"Y",camion:"CR02",aviso:""}]};

test("Cierre del día: cuenta controladas, a medias, sin empezar e impresas",()=>{
 const r=resumenCierre({dia:"2026-12-17",ruta:"CORUÑA",cargas,servidor,cotejo,ahora:new Date("2026-12-17T01:00:00Z")});
 assert.equal(r.totales.cargas,4,"sin duplicados");
 assert.equal(r.totales.controladas,2);
 assert.equal(r.totales.aMedias,1);
 assert.equal(r.totales.sinEmpezar,1);
 assert.equal(r.totales.sinImprimir,2);
 assert.equal(r.totales.incidenciasPendientes,1);
 assert.equal(r.cargas.find(f=>f.codigo==="LP26-23002").control,"Controlada con diferencias");
 assert.equal(r.cargas.find(f=>f.codigo==="LP26-23002").diferencias,1);
 assert.deepEqual(r.pendientes.faltanMeter.map(f=>f.codigo),["LP26-23588"],"el Excel se filtra por destino");
 assert.equal(r.cargas[0].control,"Sin controlar","las pendientes salen primero");
 const html=cierreHTML(r);
 assert.ok(html.includes("Cierre del día · 17/12/2026 · Coruña"));
 assert.ok(html.includes("MAHOU CLÁSICA 1/3"));
});
test("Sin Excel no inventa cargas por meter",()=>{
 const r=resumenCierre({dia:"2026-12-17",ruta:"CORUÑA",cargas,servidor});
 assert.equal(r.pendientes.faltanMeter,null);
 assert.ok(cierreHTML(r).includes("Comprobar Excel del ERP"));
});
test("Estado de control",()=>{
 assert.equal(estadoControl({panel:"cerrada"}),"Controlada");
 assert.equal(estadoControl({servidor:{estado:"finalizada",cierre_tipo:"por_control"}}),"Controlada");
 assert.equal(estadoControl({lineas:3}),"Control a medias");
 assert.equal(estadoControl({}),"Sin controlar");
});
test("El turno empieza a las 12:00",()=>{
 const a=inicioTurno(new Date(2026,11,17,2,0));assert.equal(a.getDate(),16);assert.equal(a.getHours(),12);
 const b=inicioTurno(new Date(2026,11,17,13,0));assert.equal(b.getDate(),17);assert.equal(b.getHours(),12);
});
test("Botón solo para responsable y administrador, y solo lectura",()=>{
 const page=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
 assert.ok(page.includes('id="openCierre"')&&page.includes("['responsable','administrador'].includes(perfil.rol)){$('openCierre').classList.remove('hidden');$('openPreparadores').classList.remove('hidden');"));
 const mod=readFileSync(new URL("../src/cierre-dia.mjs",import.meta.url),"utf8");
 assert.ok(!/\.rpc\(|\.insert\(|\.update\(|\.delete\(|\.upsert\(/.test(mod),"el cierre no escribe en el servidor");
 assert.ok(readFileSync(new URL("../sw.js",import.meta.url),"utf8").includes('"./src/cierre-dia.mjs"'));
});
