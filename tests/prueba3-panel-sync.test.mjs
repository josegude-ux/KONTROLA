import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {seleccionarCargasParaDescargar,rutaAcreditada,fechaDesde,crearSincronizacionPanel,resumenRonda} from "../src/prueba3-panel-sync.mjs";

const H1="a".repeat(64),H2="b".repeat(64),H3="c".repeat(64);
const fila=(codigo,hash,fecha,extra={})=>({codigo,documento_hash:hash,fecha,archivado:false,almacen:"COR_01_COR",documento_ruta:"documentos/"+codigo+"/"+hash+".pdf",...extra});

test("Panel sync: solo descarga las cargas que faltan en el dispositivo, más recientes primero",()=>{
 const rows=[fila("LP26-10001",H1,"2026-12-10"),fila("LP26-10002",H2,"2026-12-14"),fila("LP26-10003",H3,"2026-12-12")];
 const out=seleccionarCargasParaDescargar(rows,[{id:"LP26-10003"}]);
 assert.deepEqual(out.map(r=>r.codigo),["LP26-10002","LP26-10001"]);
});

test("Panel sync: ignora archivadas, rutas ajenas y huellas inválidas",()=>{
 const rows=[
  fila("LP26-10001",H1,"2026-12-10",{archivado:true}),
  fila("LP26-10002",H2,"2026-12-10",{documento_ruta:"documentos/LP26-99999/"+H2+".pdf"}),
  fila("LP26-10003","xyz","2026-12-10"),
  fila("LP26-10004",H3,"2026-12-10")
 ];
 assert.deepEqual(seleccionarCargasParaDescargar(rows,[]).map(r=>r.codigo),["LP26-10004"]);
 assert.equal(rutaAcreditada(rows[1]),false);
 assert.equal(rutaAcreditada(rows[3]),true);
});

test("Panel sync: respeta el máximo por ronda y las cargas ya omitidas",()=>{
 const rows=Array.from({length:30},(_,i)=>fila("LP26-"+String(20000+i),H1,"2026-12-"+String(10+(i%5)).padStart(2,"0")));
 assert.equal(seleccionarCargasParaDescargar(rows,[]).length,25);
 const omitir=new Set(["LP26-20000|"+H1]);
 assert.ok(!seleccionarCargasParaDescargar(rows,[],{max:30,omitir}).some(r=>r.codigo==="LP26-20000"));
});

test("Panel sync: fecha de corte de 7 días y mensaje sencillo",()=>{
 assert.equal(fechaDesde(new Date(2026,11,14,12),7),"2026-12-07");
 assert.equal(resumenRonda({importadas:0}),"");
 assert.equal(resumenRonda({importadas:1}),"Recibida 1 carga del servidor.");
 assert.equal(resumenRonda({importadas:3}),"Recibidas 3 cargas del servidor.");
});

function clienteFalso(rows,{fallaDescarga=new Set()}={}){
 const llamadas={consultas:[],descargas:[],escrituras:0};
 const consulta={filtros:[],select(){return this;},eq(k,v){this.filtros.push([k,v]);return this;},gte(k,v){this.filtros.push([k,">=",v]);return this;},order(){return this;},
  limit(){llamadas.consultas.push(this.filtros);return Promise.resolve({data:rows,error:null});},
  insert(){llamadas.escrituras++;},update(){llamadas.escrituras++;},delete(){llamadas.escrituras++;},upsert(){llamadas.escrituras++;}};
 return {llamadas,client:{
  auth:{getUser:async()=>({data:{user:{id:"u1"}}})},
  from(t){assert.equal(t,"kontrola_cargas");consulta.filtros=[];return consulta;},
  storage:{from(b){assert.equal(b,"kontrola-pdfs");return {download:async path=>{llamadas.descargas.push(path);if([...fallaDescarga].some(c=>path.includes(c)))return {data:null,error:Error("sin permiso")};return {data:new Blob(["%PDF"]),error:null};},upload(){llamadas.escrituras++;},remove(){llamadas.escrituras++;}};}}
 }};
}

test("Panel sync: importa lo que falta, solo lee del servidor y no reintenta lo que falló",async()=>{
 globalThis.File??=class extends Blob{constructor(p,n,o){super(p,o);this.name=n;}};
 const rows=[fila("LP26-10001",H1,"2026-12-13"),fila("LP26-10002",H2,"2026-12-14"),fila("LP26-10003",H3,"2026-12-12")];
 const {client,llamadas}=clienteFalso(rows,{fallaDescarga:new Set(["LP26-10003"])});
 const loads=[{id:"LP26-10001"}],avisos=[];let renders=0;
 const sync=crearSincronizacionPanel({client,getLoads:()=>loads,
  importar:async({codigo})=>{loads.push({id:codigo});return "importada";},
  notice:(m,t)=>avisos.push([m,t]),render:()=>renders++,ahora:()=>new Date(2026,11,14,12)});
 const r1=await sync.sincronizar();
 assert.equal(r1.importadas,1);
 assert.equal(r1.errores.length,1);
 assert.deepEqual(llamadas.consultas[0],[["almacen","COR_01_COR"],["archivado",false],["fecha",">=","2026-12-07"]]);
 assert.equal(llamadas.escrituras,0,"Nunca escribe en el servidor");
 assert.equal(renders,1);
 assert.deepEqual(avisos,[["Recibida 1 carga del servidor.","ok"]]);
 const r2=await sync.sincronizar();
 assert.equal(r2.importadas,0);
 assert.equal(llamadas.descargas.length,2,"No vuelve a descargar ni lo importado ni lo fallido");
 sync.detener();
});

test("Panel sync: si el panel está importando, espera a la siguiente ronda sin marcar la carga",async()=>{
 globalThis.File??=class extends Blob{constructor(p,n,o){super(p,o);this.name=n;}};
 const {client,llamadas}=clienteFalso([fila("LP26-10002",H2,"2026-12-14")]);
 let ocupado=true;const loads=[];
 const sync=crearSincronizacionPanel({client,getLoads:()=>loads,importar:async({codigo})=>{if(ocupado)return "ocupado";loads.push({id:codigo});return "importada";},ahora:()=>new Date(2026,11,14,12)});
 assert.equal((await sync.sincronizar()).importadas,0);
 ocupado=false;
 assert.equal((await sync.sincronizar()).importadas,1);
 assert.equal(llamadas.descargas.length,2);
 sync.detener();
});

test("Panel: la importación desde el servidor reutiliza el lector y no reenvía al servidor",()=>{
 const html=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
 const i=html.indexOf("async function importarCargaServidor(");
 const j=html.indexOf("let panelSync=null;",i);
 assert.ok(i>0&&j>i);
 const bloque=html.slice(i,j);
 assert.match(bloque,/readPdf\(file\)/);
 assert.match(bloque,/fingerprint\(file\)!==hash/);
 assert.match(bloque,/descarteAdapter\.decidirImportacion/);
 assert.match(bloque,/if\(!persist\(\)\)\{loads=previous;/);
 assert.ok(!bloque.includes("enviarImportacionServidor"),"No vuelve a publicar lo que ya está en el servidor");
 assert.ok(!/loads=loads\.filter/.test(bloque),"No sustituye cargas del dispositivo");
 assert.ok(readFileSync(new URL("../sw.js",import.meta.url),"utf8").includes('"./src/prueba3-panel-sync.mjs"'));
});
