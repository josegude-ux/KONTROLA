import test from "node:test";
import assert from "node:assert/strict";
import {cabeceraDesdePaginas,crearCompletadorCabeceras} from "../src/cabecera-pdf.mjs";
import {crearLectorServidor} from "../src/control-cargas-servidor.mjs";

const pagina=(lineas)=>[{number:1,width:600,items:lineas.map((t,i)=>({text:t,x:20,y:20+i*14}))}];

test("cabecera del PDF: camión FR → FERROL, repartidor y acompañante",()=>{
 const c=cabeceraDesdePaginas(pagina(["Nº carga: LP26-23622","Camión: FR1234ABC Matrícula: 1234ABC","Repartidor: DC20 JUAN PEREZ, CC10 LUIS GOMEZ Peso carga: 1.200,5"]),"LP26-23622");
 assert.equal(c.destino,"FERROL");assert.equal(c.camion,"FR1234ABC");
 assert.equal(c.repartidor,"JUAN PEREZ");assert.equal(c.acompanante,"LUIS GOMEZ");
});
test("cabecera del PDF: sin camión FR → CORUÑA; PDF de otra carga → nada",()=>{
 assert.equal(cabeceraDesdePaginas(pagina(["LP26-23627","Camión: CR5555"]),"LP26-23627").destino,"CORUÑA");
 assert.equal(cabeceraDesdePaginas(pagina(["LP26-23627","Camión: FR5555"]),"LP26-11111"),null);
});

function memoria(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))};}
const fila=(codigo,extra={})=>({codigo,fecha:"2026-12-18",ruta:null,matricula:"1234ABC",repartidor:"X",documento_hash:"a".repeat(64),documento_ruta:"r/"+codigo+".pdf",estado:"publicada",archivado:false,productos:[{sku:"PRD1",qty:1,unit:"CAJA",description:"A",location:"A1"}],...extra});
function cliente(cabeceras=[]){
 const llamadas=[];
 const q=data=>{const o={select:()=>o,eq:()=>o,gte:()=>o,in:()=>o,limit:()=>Promise.resolve({data,error:null})};return o;};
 return {llamadas,
  from:t=>q(t==="kontrola_cargas"?[fila("LP26-23622"),fila("LP26-23627")]:t==="visura_p3_cabeceras"?cabeceras:[]),
  storage:{from:()=>({download:async ruta=>({data:new Blob([ruta]),error:null})})},
  rpc:async(n,a)=>{llamadas.push([n,a]);return {error:null};}};
}

test("Control lee el destino del PDF del servidor, lo sube y lo usa sin abrir el panel",async()=>{
 const client=cliente();
 const leerPaginas=async file=>{const codigo=file.name.replace(".pdf","");return pagina([codigo,"Camión: "+(codigo.endsWith("22")?"FR1":"CR2")]);};
 const completador=crearCompletadorCabeceras({client,storage:memoria(),leerPaginas});
 const leer=crearLectorServidor({client,ahora:()=>new Date("2026-12-17T20:00:00Z"),completador});
 let avisado;const hecho=new Promise(r=>{avisado=r;});leer.onCambio=avisado;
 const primera=await leer();
 assert.deepEqual(primera.map(c=>c.destination),[undefined,undefined]);
 await hecho;
 const segunda=await leer();
 assert.deepEqual(segunda.map(c=>c.destination),["FERROL","CORUÑA"]);
 assert.equal(client.llamadas[0][0],"visura_p3_guardar_cabeceras");
 assert.deepEqual(client.llamadas[0][1].p_filas.map(f=>f.destino),["FERROL","CORUÑA"]);
});

test("si el servidor ya tiene la cabecera, no se descarga el PDF",async()=>{
 const client=cliente([{codigo:"LP26-23622",destino:"FERROL",repartidor:"A",acompanante:"",observaciones:""},{codigo:"LP26-23627",destino:"CORUÑA",repartidor:"B",acompanante:"",observaciones:""}]);
 let leidas=0;
 const completador=crearCompletadorCabeceras({client,storage:memoria(),leerPaginas:async()=>{leidas++;return [];}});
 const r=await crearLectorServidor({client,ahora:()=>new Date("2026-12-17T20:00:00Z"),completador})();
 assert.deepEqual(r.map(c=>c.destination),["FERROL","CORUÑA"]);
 await new Promise(r=>setTimeout(r,10));assert.equal(leidas,0);
});

test("Control ordena dentro de cada estado de más a menos bultos",async()=>{
 const {ordenarPorEstado}=await import("../src/control-cargas-preparacion.mjs");
 const {cargaDesdeServidor}=await import("../src/control-cargas-servidor.mjs");
 const a=cargaDesdeServidor(fila("LP26-20001",{bultos:50})),b=cargaDesdeServidor(fila("LP26-20002",{bultos:120})),c=cargaDesdeServidor(fila("LP26-20003",{bultos:80}));
 const est={"LP26-20001":"pendiente","LP26-20002":"pendiente","LP26-20003":"iniciada"};
 assert.deepEqual(ordenarPorEstado([a,b,c],l=>est[l.id]).map(l=>l.id),["LP26-20003","LP26-20002","LP26-20001"]);
});
