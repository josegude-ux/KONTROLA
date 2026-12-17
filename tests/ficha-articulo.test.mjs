import test from "node:test";
import assert from "node:assert/strict";
import {prepararFicha,htmlFicha,fechaInventario} from "../src/ficha-articulo.mjs";

const data={sku:"PRD0000085",descripcion:"ACEITE OLIVA",unidad:"GARRAFA",total:26,
 inventario:{archivo:"20261210-Diario de inventario físico de almacén.xlsx",subido_en:"2026-12-10T18:33:42Z"},
 lineas:[{ubicacion:"F28-P03",zona:"10-PAS-F",lote:"4010411",caducidad:"2027-01-23",cantidad:8},
  {ubicacion:"ROT01",zona:"10-EXTERIO",lote:"4001523",caducidad:"2024-10-10",cantidad:6},
  {ubicacion:"ROT01",zona:"10-EXTERIO",lote:"4006434",caducidad:"2025-12-18",cantidad:12}]};

test("agrupa lotes por ubicación y pone primero la de la hoja",()=>{
 const f=prepararFicha(data,{ubicacionCarga:"rot01",hoy:new Date("2026-12-16T12:00:00")});
 assert.equal(f.fecha,"10/12/2026");
 assert.deepEqual(f.ubicaciones.map(u=>[u.ubicacion,u.total,u.prevista]),[["ROT01",18,true],["F28-P03",8,false]]);
 assert.equal(f.ubicaciones[0].lotes.every(l=>l.caducado),true);
 assert.equal(f.ubicaciones[1].lotes[0].caducado,false);
});

test("avisa si la ubicación de la hoja no está en el inventario",()=>{
 const f=prepararFicha(data,{ubicacionCarga:"A01-P01"});
 assert.equal(f.previstaEnInventario,false);
 assert.match(htmlFicha(f,{location:"A01-P01"}),/no aparece en el inventario/);
});

test("sin existencias o sin inventario",()=>{
 assert.match(htmlFicha(prepararFicha({...data,lineas:[],total:0}),{}),/no aparece en ese inventario/);
 assert.match(htmlFicha(prepararFicha({sku:"X",inventario:null}),{}),/No hay ningún inventario/);
});

test("escapa textos del inventario",()=>{
 const html=htmlFicha(prepararFicha({...data,descripcion:"<b>x</b>"}),{});
 assert.ok(!html.includes("<b>x</b>"));
});

test("fecha de inventario sin fecha en el nombre usa la de subida",()=>{
 assert.equal(fechaInventario({archivo:"inventario.xlsx",subido_en:"2026-12-10T18:33:42Z"}),"10/12/2026");
});

test("separa almacén, camiones y devoluciones",async()=>{
 const {grupoDeZona}=await import("../src/ficha-articulo.mjs");
 const f=prepararFicha({sku:"PRD0005422",total:2533,inventario:{archivo:"20261210-x.xlsx"},lineas:[
  {ubicacion:"DEV",zona:"10-MERMAS",cantidad:14},{ubicacion:"RET-06",zona:"10-1RET",cantidad:1534},
  {ubicacion:"Z10-CALM-CAR-27",zona:"10-CARGA",cantidad:731},{ubicacion:"ZLIQUIDAC",zona:"10-LIQUIDA",cantidad:7}]});
 assert.equal(f.enAlmacen,1534);assert.equal(f.enCamiones,731);assert.equal(f.devoluciones,21);
 assert.deepEqual(f.ubicaciones.map(u=>u.ubicacion),["RET-06","Z10-CALM-CAR-27","DEV","ZLIQUIDAC"]);
 assert.equal(grupoDeZona("","Z10-ABC-CAR-01"),"camion");
 assert.match(htmlFicha(f,{}),/En almacén/);
});
