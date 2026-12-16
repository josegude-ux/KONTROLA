import test from "node:test";
import assert from "node:assert/strict";
import {buildPreparationReport,filterProducts,desglosarBultos,totalBultosDelDesglose} from "../src/report.mjs";

const load={
  codigo:"LP26-12345",fecha:"2026-10-25",matricula:"1234ABC",ruta:"Norte",
  repartidor:"Ana",almacen:"COR_02_NAR",peso_kg:1200,referencias:2,
  productos:[
    {sku:"PRD0000001",description:"Caja uno",location:"A101-1",qty:2,unit:"CAJA"},
    {sku:"PRD0000002",description:"Frío",location:"ZFRIO",qty:3,unit:"PACK"}
  ]
};

test("processed preparation sheet contains identification and aisle detail",()=>{
  const html=buildPreparationReport(load);
  for(const value of ["LP26-12345","COR_02_NAR","1234ABC","PRD0000001","A101-1","Caja uno","2","CAJA"]){
    assert.match(html,new RegExp(value));
  }
  assert.doesNotMatch(html,/CONTROL ENVASES|PALETS/i);
});

test("document search matches reference, location and description",()=>{
  assert.equal(filterProducts(load.productos,"prd0000002").length,1);
  assert.equal(filterProducts(load.productos,"a101").length,1);
  assert.equal(filterProducts(load.productos,"frío").length,1);
  assert.equal(filterProducts(load.productos,"inexistente").length,0);
});

test("report output escapes untrusted document text",()=>{
  const html=buildPreparationReport({...load,repartidor:"<img src=x onerror=alert(1)>"}); 
  assert.doesNotMatch(html,/<img/i);
  assert.match(html,/&lt;img/i); // el repartidor sale en MAYÚSCULAS (nombre corto)
});

test("Informe impreso respeta cajas antes de botellas y cantidad descendente",()=>{
 const html=buildPreparationReport({...load,productos:[
  {sku:"BOT1",location:"A101-1",qty:20,unit:"BOTELLA"},
  {sku:"CAJA2",location:"A101-2",qty:2,unit:"CAJA"},
  {sku:"CAJA1",location:"A101-3",qty:9,unit:"CAJA"},
  {sku:"BOT2",location:"A101-4",qty:4,unit:"BOTELLA"}
 ]});
 assert.ok(html.indexOf("CAJA1")<html.indexOf("CAJA2"));
 assert.ok(html.indexOf("CAJA2")<html.indexOf("BOT1"));
 assert.ok(html.indexOf("BOT1")<html.indexOf("BOT2"));
});

test("cada pasillo totaliza solo productos de su zona",()=>{
 const html=buildPreparationReport({...load,productos:[
  {sku:"A1",location:"A01-P01",qty:7,unit:"CAJA"},
  {sku:"A2",location:"A02-P02",qty:3,unit:"CAJA"},
  {sku:"B1",location:"B01-P01",qty:5,unit:"CAJA"}
 ]});
 assert.match(html,/TOTAL PASILLO A · 2 referencia\(s\) · 10 CAJA/);
 assert.match(html,/TOTAL PASILLO B · 1 referencia\(s\) · 5 CAJA/);
});

test("el total separa unidades y descarta cantidades no preparables",()=>{
 const html=buildPreparationReport({...load,productos:[
  {sku:"A1",location:"A01-P01",qty:2,unit:"CAJA"},
  {sku:"A2",location:"A02-P02",qty:1.5,unit:"CAJA"},
  {sku:"A3",location:"A03-P03",qty:6,unit:"BOTELLA"},
  {sku:"A4",location:"A04-P04",qty:0,unit:"CAJA"},
  {sku:"B1",location:"B01-P01",qty:8,unit:"CAJA"}
 ]});
 assert.match(html,/TOTAL PASILLO A · 3 referencia\(s\) · 6 BOTELLA · 3,5 CAJA/);
 assert.match(html,/TOTAL PASILLO B · 1 referencia\(s\) · 8 CAJA/);
 assert.doesNotMatch(html,/TOTAL PASILLO A[^<]*17,5/);
});

test("los totales escapan unidades potencialmente maliciosas",()=>{
 const html=buildPreparationReport({...load,productos:[{sku:"A1",location:"A01-P01",qty:2,unit:"<script>alert(1)</script>"}]});
 assert.match(html,/TOTAL PASILLO A/);
 assert.doesNotMatch(html,/<script>/);
 assert.match(html,/&lt;SCRIPT&gt;/);
});

test("el desglose para tarjetas suma unidades iguales sin mezclar cajas y botellas",()=>{
  const result=desglosarBultos([
    {qty:10,unit:"CAJA"},{qty:4,unit:" caja "},
    {qty:8,unit:"BOTELLA"},{qty:1.5,unit:"BOTELLA"},
    {qty:0,unit:"CAJA"},{qty:-2,unit:"BOTELLA"},
    {qty:"invalido",unit:"CAJA"}
  ]);
  assert.deepEqual(result,[
    {unidad:"BOTELLA",cantidad:9.5},
    {unidad:"CAJA",cantidad:14}
  ]);
});

test("el desglose no inventa un total sin líneas de mercancía",()=>{
  assert.deepEqual(desglosarBultos(),[]);
  assert.deepEqual(desglosarBultos(null),[]);
  assert.deepEqual(desglosarBultos([{qty:0,unit:"CAJA"}]),[]);
});

test("la hoja de preparación comparte el cálculo con la vista de cargas",()=>{
  const productos=[
    {sku:"1",location:"A01",qty:2,unit:"CAJA"},
    {sku:"2",location:"A02",qty:5,unit:"CAJA"},
    {sku:"3",location:"A03",qty:3,unit:"BOTELLA"}
  ];
  const html=buildPreparationReport({...load,productos});
  for(const {cantidad,unidad} of desglosarBultos(productos)){
    assert.ok(html.includes(String(cantidad)+" "+unidad));
  }
});

test("el total de bultos corresponde a la suma del desglose mostrado",()=>{
  const desglose=desglosarBultos([
    {qty:8,unit:"CAJA"},{qty:2,unit:"CAJA"},
    {qty:3,unit:"BOTELLA"},{qty:0,unit:"PALET"}
  ]);
  assert.deepEqual(desglose,[{unidad:"BOTELLA",cantidad:3},{unidad:"CAJA",cantidad:10}]);
  assert.equal(totalBultosDelDesglose(desglose),13);
});

test("el total de bultos no inventa cero cuando falta el desglose",()=>{
  assert.equal(totalBultosDelDesglose(desglosarBultos(null)),null);
  assert.equal(totalBultosDelDesglose([]),null);
  assert.equal(totalBultosDelDesglose([{unidad:"CAJA",cantidad:NaN}]),null);
});
