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

test("cabecera compartida del servidor completa la carga",async()=>{
 const {conCabecera}=await import("../src/control-cargas-servidor.mjs");
 const c=conCabecera({id:"LP26-1",driver:"CC0",origen:"servidor"},{repartidor:"JUAN PEREZ",acompanante:"ANA LOPEZ",observaciones:"OJO"});
 const d=datosReparto(c);
 assert.equal(d.observaciones,"OJO");assert.ok(d.repartidor.includes(" / "));
});
test("el panel solo sube cabeceras nuevas o cambiadas",async()=>{
 const {cabecerasParaEnviar}=await import("../src/prueba3-panel-sync.mjs");
 const locales=[{id:"LP26-10001",driver:"JUAN",observations:"A"},{id:"LP26-10002",driver:"ANA"},{id:"XX",driver:"Z"},{id:"LP26-10003",truck:"FR01"}];
 const f=cabecerasParaEnviar(locales,{"LP26-10002":"ANA|||CORUÑA"});
 assert.deepEqual(f.map(x=>x.codigo),["LP26-10001","LP26-10003"]);
 assert.equal(f[0].firma,"JUAN||A|CORUÑA");
 assert.equal(f[1].destino,"FERROL");
});

test("«Huecos» no es una matrícula",async()=>{
 const {matriculaDe}=await import("../src/control-cargas-checklist-ui.mjs");
 assert.equal(matriculaDe({plate:"Huecos"}),"");
 assert.equal(matriculaDe({plate:"2554JRM"}),"2554JRM");
});
