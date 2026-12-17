import test from "node:test";
import assert from "node:assert/strict";
import {datosReparto} from "../src/control-cargas-checklist-ui.mjs";
import {combinarCargas} from "../src/control-cargas-servidor.mjs";

test("repartidor con apodo, acompañante y observaciones",()=>{
 const d=datosReparto({driver:"SANTIAGO JOSE OTERO LOPEZ",companion:"",observations:"  Llamar  antes "});
 assert.equal(d.repartidor,"SANTI");assert.equal(d.observaciones,"Llamar antes");
});
test("código del servidor que no es un nombre no se muestra",()=>{
 assert.equal(datosReparto({driver:"CC0",origen:"servidor"}).repartidor,"");
});
test("al combinar con el servidor se conservan repartidor y observaciones del panel",()=>{
 const local={id:"LP26-1",pdfHash:"a".repeat(64),products:[{sku:"P1",qty:1,unit:"CAJA"}],driver:"JUAN PEREZ",observations:"OJO"};
 const srv={id:"LP26-1",pdfHash:"b".repeat(64),products:[{sku:"P1",qty:2,unit:"CAJA"}],driver:"CC0",origen:"servidor"};
 const [c]=combinarCargas([local],[srv]);
 assert.equal(c.driver,"JUAN PEREZ");assert.equal(c.observations,"OJO");
});
