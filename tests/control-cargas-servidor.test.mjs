import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {cargaDesdeServidor,combinarCargas,crearLectorServidor,desdeFecha} from "../src/control-cargas-servidor.mjs";
import {verificationAllowed} from "../src/control-cargas-checklist.mjs";

const H="a".repeat(64);
const fila=(over={})=>({codigo:"LP26-23516",fecha:"2026-12-17",ruta:null,matricula:"2554JRM",repartidor:"X",documento_hash:H,estado:"publicada",archivado:false,
 productos:[{qty:"10.000",sku:"PRD0008797",unit:"CAJA",location:"G05-P01",description:"TONICA",pdfOriginal:null}],...over});

test("fila del servidor → carga verificable con el formato del panel",()=>{
 const c=cargaDesdeServidor(fila());
 assert.equal(c.id,"LP26-23516");assert.equal(c.date,"2026-12-17");assert.equal(c.plate,"2554JRM");
 assert.deepEqual(c.products,[{sku:"PRD0008797",location:"G05-P01",description:"TONICA",qty:10,unit:"CAJA"}]);
 assert.ok(verificationAllowed(c));
 assert.equal(c.destination,undefined);
 assert.equal(cargaDesdeServidor(fila(),{destino:"FERROL"}).destination,"FERROL");
 assert.equal(cargaDesdeServidor(fila({productos:[]})),null);
 assert.equal(cargaDesdeServidor(fila({documento_hash:"x"})),null);
 assert.equal(cargaDesdeServidor(fila({codigo:"ABC"})),null);
});

test("combinar: móvil si es la misma hoja; servidor si difiere o solo está allí",()=>{
 const srv=cargaDesdeServidor(fila());
 const igual={...srv,origen:"panel",truck:"CR1",destination:"CORUÑA"};
 assert.equal(combinarCargas([igual],[srv])[0],igual);
 const distinta={...igual,products:[{...igual.products[0],qty:9}]};
 const r=combinarCargas([distinta],[srv]);
 assert.equal(r.length,1);assert.equal(r[0].origen,"servidor");assert.equal(r[0].products[0].qty,10);assert.equal(r[0].destination,"CORUÑA");
 const soloMovil={...igual,id:"LP26-11111"};
 assert.deepEqual(combinarCargas([soloMovil],[srv]).map(c=>c.id),["LP26-11111","LP26-23516"]);
 assert.deepEqual(combinarCargas([soloMovil],[]),[soloMovil]);
});

test("lector: últimos 7 días, sin archivadas ni descartadas; destino del ajuste o del panel",async()=>{
 const llamadas=[];
 const q=(tabla,data)=>{const o={select(){return o},eq(){return o},gte(c,v){llamadas.push([tabla,c,v]);return o},in(){return o},limit(){return Promise.resolve({data,error:null})}};return o;};
 const client={from:t=>t==="kontrola_cargas"?q(t,[fila(),fila({codigo:"LP26-1",archivado:true}),fila({codigo:"LP26-22222",estado:"descartada"}),fila({codigo:"LP26-33333"})]):
  t==="visura_p3_ajustes"?q(t,[{codigo:"LP26-33333",destino:"",ruta:"R9"}]):q(t,[{codigo:"LP26-33333",ruta:"FERROL"},{codigo:"LP26-23516",ruta:"CORUÑA"}])};
 const lista=await crearLectorServidor({client,ahora:()=>new Date("2026-12-17T14:00:00Z")})();
 assert.deepEqual(lista.map(c=>c.id),["LP26-23516","LP26-33333"]);
 assert.equal(lista[1].destination,"FERROL");assert.equal(lista[1].route,"R9");
 assert.deepEqual(llamadas,[["kontrola_cargas","fecha","2026-12-10"]]);
 assert.equal(desdeFecha(new Date("2026-12-17T14:00:00Z")),"2026-12-10");
});

test("Control de Cargas usa el lector del servidor y la app lo pasa",()=>{
 const ui=readFileSync(new URL("../src/control-cargas-checklist-ui.mjs",import.meta.url),"utf8");
 const app=readFileSync(new URL("../src/app.mjs",import.meta.url),"utf8");
 const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
 assert.match(ui,/combinarCargas\(locales\(\),cargasSrv\)/);assert.match(ui,/const locales=\(\)=>\{const aMano=readLoads\(storage,scope\)/);
 assert.match(ui,/cargarServidor\(\)\.then\(\(\)=>sincronizar\(\)\)/);
 assert.match(app,/crearLectorServidor\(\{client,completador:crearCompletadorCabeceras\(/);
 assert.match(sw,/\.\/src\/cabecera-pdf\.mjs/);
 assert.match(app,/fichaArticulo,servidor[,}]/);
 assert.match(sw,/\.\/src\/control-cargas-servidor\.mjs/);
});
