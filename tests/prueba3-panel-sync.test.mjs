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
  // 0.3.106: la cabecera (repartidor, observaciones, destino) se comparte por RPC, no es escritura directa.
  rpc:async n=>n==="visura_p3_guardar_cabeceras"?{data:0,error:null}:{data:null,error:Error("rpc inesperada "+n)},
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
 assert.match(bloque,/if\(!await persistSeguro\(\)\)\{loads=previous;/);
 assert.ok(!bloque.includes("enviarImportacionServidor"),"No vuelve a publicar lo que ya está en el servidor");
 assert.ok(!/loads=loads\.filter/.test(bloque),"No sustituye cargas del dispositivo");
 assert.ok(readFileSync(new URL("../sw.js",import.meta.url),"utf8").includes('"./src/prueba3-panel-sync.mjs"'));
});

import {candidatasParaEnviar} from "../src/prueba3-panel-sync.mjs";
const dia=r=>r.dia;
const local=(id,extra={})=>({id,pdfHash:H1,dia:"2026-12-13",warehouse:"COR_01_COR",date:"13/12/2026",products:[],...extra});

test("Envío: solo cargas propias, recientes, activas, con huella y que no se estén publicando ya",()=>{
 const ahora=new Date("2026-12-14T12:00:00Z");
 const locales=[
  local("LP26-30001"),
  local("LP26-30002",{origen:"servidor"}),
  local("LP26-30003",{dia:"2026-12-01"}),
  local("LP26-30004",{descartada:true}),
  local("LP26-30005",{pdfHash:"x"}),
  local("LP26-30006",{updatedAt:"2026-12-14T11:59:00Z"}),
  local("lp26-30007")
 ];
 const out=candidatasParaEnviar(locales,{desde:"2026-12-07",dia,esActiva:r=>!r.descartada,ahora});
 assert.deepEqual(out.map(r=>r.id),["LP26-30001"]);
});

function clienteEnvio({rol="administrador",enServidor=[],falla=null}={}){
 const log=[];
 const q={select(){return q},eq(){return q},gte(){return q},order(){return q},
  limit(){return Promise.resolve({data:[],error:null})},
  in(k,v){log.push(["in",v]);return Promise.resolve({data:enServidor.map(codigo=>({codigo})),error:null})}};
 return {log,client:{
  auth:{getUser:async()=>({data:{user:{id:"u1"}}})},
  from(){return q;},
  rpc:async(n,a)=>{log.push([n,a]);
   if(n==="kontrola_mi_perfil")return {data:[{id:"u1",activo:true,rol}],error:null};
   if(n==="visura_p3_guardar_cabeceras")return {data:0,error:null};
   if(n==="kontrola_reservar_importacion_preparacion")return {data:[{out_id:"imp-"+a.p_codigo,out_documento_ruta:"documentos/"+a.p_codigo+"/"+a.p_hash+".pdf",out_estado:"reservada"}],error:null};
   if(n==="kontrola_publicar_preparacion"){if(falla&&a.p_carga.codigo===falla)return {data:null,error:Error("rechazada")};return {data:[{out_codigo:a.p_carga.codigo,out_revision:1}],error:null};}
   return {data:null,error:Error("rpc inesperada "+n)};},
  storage:{from(b){assert.equal(b,"kontrola-pdfs");return {download:async()=>({data:null,error:Error("no")}),upload:async(path)=>{log.push(["upload",path]);return {error:null};}};}}
 }};
}

test("Envío: publica lo que falta en el servidor con el flujo normal y no repite",async()=>{
 globalThis.File??=class extends Blob{constructor(p,n,o){super(p,o);this.name=n;}};
 const {createHash}=await import("node:crypto");
 const pdf=new TextEncoder().encode("%PDF-prueba");
 const hash=createHash("sha256").update(pdf).digest("hex");
 const loads=[local("LP26-30001",{pdfHash:hash}),local("LP26-30002",{pdfHash:hash}),local("LP26-30003",{pdfHash:hash})];
 const {client,log}=clienteEnvio({enServidor:["LP26-30002"],falla:"LP26-30003"});
 const avisos=[];
 const sync=crearSincronizacionPanel({client,getLoads:()=>loads,importar:async()=>"existe",notice:m=>avisos.push(m),ahora:()=>new Date("2026-12-14T12:00:00Z"),
  envio:{leerOriginal:async()=>new Blob([pdf]),huella:async b=>createHash("sha256").update(new Uint8Array(await b.arrayBuffer())).digest("hex"),dia,esActiva:()=>true}});
 const r=await sync.sincronizar();
 assert.equal(r.enviadas,1,JSON.stringify(r));
 assert.equal(r.errores.length,1);
 const publicadas=log.filter(x=>x[0]==="kontrola_publicar_preparacion").map(x=>x[1].p_carga.codigo);
 assert.deepEqual(publicadas,["LP26-30001","LP26-30003"]);
 assert.ok(log.some(x=>x[0]==="upload"&&x[1]==="documentos/LP26-30001/"+hash+".pdf"));
 assert.deepEqual(avisos,["Enviada al servidor 1 carga que faltaba."]);
 const antes=log.length;
 const r2=await sync.sincronizar();
 assert.equal(r2.enviadas,0);
 assert.ok(!log.slice(antes).some(x=>x[0]==="kontrola_publicar_preparacion"),"Lo rechazado no se reintenta en bucle");
 sync.detener();
});

test("Envío: un operario no publica nada",async()=>{
 const {client,log}=clienteEnvio({rol:"operario"});
 const sync=crearSincronizacionPanel({client,getLoads:()=>[local("LP26-30001")],importar:async()=>"existe",ahora:()=>new Date("2026-12-14T12:00:00Z"),
  envio:{leerOriginal:async()=>new Blob(["x"]),huella:async()=>H1,dia,esActiva:()=>true}});
 assert.equal((await sync.sincronizar()).enviadas,0);
 assert.ok(!log.some(x=>x[0]!=="kontrola_mi_perfil"&&x[0]!=="visura_p3_guardar_cabeceras"));
 await assert.rejects(sync.publicar({file:new Blob(["x"]),parsed:local("LP26-30001")}),/Solo responsable/);
 sync.detener();
});

import {ajustesParaAplicar,ajusteValido} from "../src/prueba3-panel-sync.mjs";

test("Ajustes: valida destino y ruta",()=>{
 assert.ok(ajusteValido("destino","FERROL"));
 assert.ok(ajusteValido("destino",""));
 assert.ok(!ajusteValido("destino","MADRID"));
 assert.ok(ajusteValido("ruta","Ruta 7"));
 assert.ok(!ajusteValido("ruta","x".repeat(121)));
 assert.ok(!ajusteValido("peso","1"));
});

test("Ajustes: aplica lo distinto, ignora cargas ajenas y respeta cambios propios pendientes",()=>{
 const locales=[{id:"LP26-1",destination:"CORUÑA",route:"A"},{id:"LP26-2",destination:"",route:""}];
 const filas=[
  {codigo:"LP26-1",destino:"FERROL",ruta:"A"},
  {codigo:"LP26-2",destino:"FERROL",ruta:"Nueva"},
  {codigo:"LP26-9",destino:"FERROL",ruta:null}
 ];
 assert.deepEqual(ajustesParaAplicar(filas,locales,{"LP26-2|destino":{}}),[
  {codigo:"LP26-1",cambios:{destination:"FERROL"}},
  {codigo:"LP26-2",cambios:{route:"Nueva"}}
 ]);
});

function memoria(){const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};}
function clienteAjustes({filas=[],fallo=null}={}){
 const log=[];
 const q=t=>{const o={select(){return o},eq(){return o},gte(){return o},order(){return o},in(){return Promise.resolve({data:[],error:null})},
  limit(){return Promise.resolve({data:t==="visura_p3_ajustes"?filas:[],error:null})}};return o;};
 return {log,client:{auth:{getUser:async()=>({data:{user:{id:"u1"}}})},from:q,
  rpc:async(n,a)=>{log.push([n,a]);if(n==="kontrola_mi_perfil")return {data:[{activo:true,rol:"operario"}],error:null};
   if(n==="visura_p3_guardar_ajuste"){if(fallo)return {data:null,error:fallo};return {data:[{out_codigo:a.p_codigo}],error:null};}
   return {data:null,error:Error(n)};},
  storage:{from(){return {download:async()=>({data:null,error:Error("no")})};}}}};
}

test("Ajustes: un cambio se envía, sale de la cola y el del otro aparato se aplica",async()=>{
 const storage=memoria(),loads=[{id:"LP26-50001",destination:"CORUÑA"},{id:"LP26-50002",destination:"CORUÑA"}];
 const {client,log}=clienteAjustes({filas:[{codigo:"LP26-50002",destino:"FERROL",ruta:null}]});
 const aplicados=[],avisos=[];
 const sync=crearSincronizacionPanel({client,getLoads:()=>loads,importar:async()=>"existe",notice:m=>avisos.push(m),ahora:()=>new Date("2026-12-14T12:00:00Z"),
  ajustes:{storage,clave:"k",aplicar:(c,cambios)=>{aplicados.push([c,cambios]);Object.assign(loads.find(r=>r.id===c),cambios);return true;}}});
 assert.equal(sync.guardarAjuste("LP26-50001","destino","FERROL"),true);
 assert.equal(sync.guardarAjuste("LP26-50001","destino","MADRID"),false);
 const r=await sync.sincronizar();
 assert.deepEqual(log.filter(x=>x[0]==="visura_p3_guardar_ajuste").map(x=>x[1]),[{p_almacen:"COR_01_COR",p_codigo:"LP26-50001",p_campo:"destino",p_valor:"FERROL"}]);
 assert.equal(storage.getItem("k"),"{}");
 assert.deepEqual(aplicados,[["LP26-50002",{destination:"FERROL"}]]);
 assert.equal(r.ajustesRecibidos,1);
 assert.deepEqual(avisos,["Actualizado 1 destino o ruta cambiado en otro aparato."]);
 sync.detener();
});

test("Ajustes: sin red se conservan en la cola; un rechazo del servidor no se reintenta",async()=>{
 const storage=memoria();
 const red=clienteAjustes({fallo:Object.assign(Error("Failed to fetch"),{code:""})});
 const s1=crearSincronizacionPanel({client:red.client,getLoads:()=>[],importar:async()=>"existe",ajustes:{storage,clave:"k",aplicar:()=>true}});
 s1.guardarAjuste("LP26-50001","ruta","R1");
 await s1.sincronizar();
 assert.ok(JSON.parse(storage.getItem("k"))["LP26-50001|ruta"],"Debe quedar pendiente");
 s1.detener();
 const rechazo=clienteAjustes({fallo:Object.assign(Error("SIN_AUTORIZACION"),{code:"42501"})});
 const s2=crearSincronizacionPanel({client:rechazo.client,getLoads:()=>[],importar:async()=>"existe",ajustes:{storage,clave:"k",aplicar:()=>true}});
 await s2.sincronizar();
 assert.equal(storage.getItem("k"),"{}");
 s2.detener();
});

test("Panel sync: trae las observaciones del servidor para las cargas que no están en el aparato",async()=>{
 const consultas=[];let renders=0,fallo=null;
 const from=t=>{const c={t,filtros:[]};consultas.push(c);const q={select(){return q},eq(k,v){c.filtros.push([k,v]);return q},gte(){return q},order(){return q},
  limit:async()=>t!=="visura_p3_cabeceras"?{data:[],error:null}:fallo?{data:null,error:fallo}:{data:[{codigo:"LP26-24044",observaciones:"CENTRO 5+PUERTO"},{codigo:"LP26-24045",observaciones:""}],error:null}};return q;};
 const client={auth:{getUser:async()=>({data:{user:{id:"u1"}}})},from,rpc:async()=>({data:[{activo:true,rol:"operario"}],error:null}),storage:{from(){return {}}}};
 const sync=crearSincronizacionPanel({client,getLoads:()=>[],importar:async()=>"existe",render:()=>renders++,observaciones:true});
 assert.equal(sync.observaciones().size,0);
 await sync.sincronizar();
 assert.equal(sync.observaciones().get("LP26-24044"),"CENTRO 5+PUERTO");
 assert.equal(sync.observaciones().has("LP26-24045"),false);
 assert.deepEqual(consultas.find(c=>c.t==="visura_p3_cabeceras").filtros,[["almacen","COR_01_COR"]]);
 assert.equal(renders,1);
 await sync.sincronizar();
 assert.equal(renders,1,"Sin cambios no se repinta la lista");
 fallo=Error("caído");
 const r=await sync.sincronizar();
 assert.match(r.errores.join(),/observaciones: caído/);
 assert.equal(sync.observaciones().size,1,"Si el servidor falla se conserva lo ya leído");
 sync.detener();
});
