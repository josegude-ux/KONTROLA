import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {deflateRawSync} from "node:zlib";
import {leerFilasXlsx,cargasDeFilas,leerExcelPanelCargas,cotejarConVisura,avisoCarga} from "../src/excel-panel-cargas.mjs";
import {crearSincronizacionPanel,lotesImpresion,mezclarImpresiones} from "../src/prueba3-panel-sync.mjs";

// ---------- Excel de prueba (datos inventados) con el mismo formato que exporta el ERP ----------
function crc32(b){let c,crc=0xffffffff;for(const x of b){c=(crc^x)&0xff;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;crc=(crc>>>8)^c;}return (crc^0xffffffff)>>>0;}
function zip(files){
 const partes=[],central=[];let off=0;
 for(const [nombre,texto] of Object.entries(files)){
  const datos=Buffer.from(texto,"utf8"),comp=deflateRawSync(datos),n=Buffer.from(nombre);
  const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(8,8);h.writeUInt32LE(crc32(datos),14);h.writeUInt32LE(comp.length,18);h.writeUInt32LE(datos.length,22);h.writeUInt16LE(n.length,26);
  partes.push(h,n,comp);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(8,10);c.writeUInt32LE(crc32(datos),16);c.writeUInt32LE(comp.length,20);c.writeUInt32LE(datos.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(off,42);
  central.push(c,n);off+=30+n.length+comp.length;
 }
 const cd=Buffer.concat(central),fin=Buffer.alloc(22);
 fin.writeUInt32LE(0x06054b50,0);fin.writeUInt16LE(central.length/2,8);fin.writeUInt16LE(central.length/2,10);fin.writeUInt32LE(cd.length,12);fin.writeUInt32LE(off,16);
 return new Uint8Array(Buffer.concat([...partes,cd,fin]));
}
const cel=(ref,v)=>typeof v==="number"?`<x:c r="${ref}" t="n"><x:v>${v}</x:v></x:c>`:`<x:c r="${ref}" t="inlineStr"><x:is><x:t xml:space="preserve">${v}</x:t></x:is></x:c>`;
const COLS="ABCDEFGHIJKLMNOP".split("");
const CAB=["Tipo carga","Cód. camión","Nombre repartidor","Cód. repartidor","Cód. auxiliar 1","Fecha","No. carga","Observaciones","Cód. almacén descarga","Nº clientes","Total peso bruto","Estado carga automática"];
function excelERP(filas){
 const xml=[CAB,...filas].map((f,i)=>`<x:row r="${i+1}">`+f.map((v,j)=>cel(COLS[j]+(i+1),v)).join("")+"</x:row>").join("");
 return zip({"xl/workbook.xml":"<x:workbook/>","xl/worksheets/sheet1.xml":`<?xml version="1.0"?><x:worksheet xmlns:x="x"><x:sheetData>${xml}</x:sheetData></x:worksheet>`});
}
const fila=(codigo,rep,obs,cli,estado="Cerrada")=>["Preventa","CR0000AAA",rep,"CC1","",46373,codigo,obs,"COR_01_COR",cli,100,estado];

test("Excel ERP: lee las cargas del «Panel de cargas» (texto en línea, fecha Excel, acentos)",async()=>{
 const bytes=excelERP([fila("LP26-90001","PEPE PÉREZ","CENTRO &amp; PUERTO",12),fila("LP26-90002","ANA","ANULAR",2),fila("LP26-90001","PEPE PÉREZ","duplicada",1),fila("TOTAL","","",0)]);
 const cargas=await leerExcelPanelCargas(bytes);
 assert.equal(cargas.length,2);
 assert.deepEqual(cargas[0],{codigo:"LP26-90001",repartidor:"PEPE PÉREZ",camion:"CR0000AAA",observaciones:"CENTRO & PUERTO",clientes:12,peso:100,estadoCarga:"Cerrada",fecha:"2026-12-17"});
 assert.equal(avisoCarga(cargas[1]),"Marcada «ANULAR» en el ERP");
});

test("Excel ERP: también vale con textos compartidos (Excel guardado de nuevo)",async()=>{
 const hoja=`<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="C2" t="str"><v>X</v></c></row></sheetData></worksheet>`;
 const ss=`<sst><si><t>No. carga</t></si><si><r><t>Observ</t></r><r><t>aciones</t></r></si><si><t>LP26-90010</t></si></sst>`;
 const filas=await leerFilasXlsx(zip({"xl/worksheets/sheet1.xml":hoja,"xl/sharedStrings.xml":ss}));
 assert.deepEqual(filas,[["No. carga","","Observaciones"],["LP26-90010","","X"]]);
 assert.equal(cargasDeFilas(filas)[0].observaciones,"X");
});

test("Excel ERP: avisa si el archivo no es el panel de cargas",async()=>{
 await assert.rejects(leerExcelPanelCargas(new Uint8Array([1,2,3])),/no es un Excel/);
 assert.throws(()=>cargasDeFilas([["Hola","Adiós"],["1","2"]]),/No encuentro la columna/);
 assert.throws(()=>cargasDeFilas([["No. carga"],["nada"]]),/ningún número de carga/);
});

test("Cotejo: separa las que faltan por meter, las que faltan por imprimir y las impresas",()=>{
 const excel=[{codigo:"LP26-1"},{codigo:"LP26-2",observaciones:"S.51 - DISTRIOR",clientes:1},{codigo:"LP26-3",estadoCarga:"Abierta"},{codigo:"LP26-4"}].map(c=>({repartidor:"",observaciones:"",clientes:1,estadoCarga:"Cerrada",...c}));
 const res=cotejarConVisura(excel,{enVisura:new Set(["LP26-1","LP26-4","LP26-99"]),impresas:new Map([["LP26-4",{veces:2,ultima_en:"2026-12-16T17:00:00Z"}]])});
 assert.deepEqual(res.faltanMeter.map(c=>[c.codigo,c.aviso]),[["LP26-2","Traspaso S.51"],["LP26-3","Carga todavía abierta en el ERP"]]);
 assert.deepEqual(res.faltanImprimir.map(c=>c.codigo),["LP26-1"]);
 assert.deepEqual(res.impresas.map(c=>[c.codigo,c.impresion.veces]),[["LP26-4",2]]);
 assert.equal(res.total,4);
});

// ---------- Hojas impresas compartidas ----------
test("Impresas: la cola se agrupa por hora y se mezcla con lo del servidor",()=>{
 const cola={"LP26-60001":"2026-12-16T10:00:00.000Z","LP26-60002":"2026-12-16T10:00:00.000Z","LP26-60003":"2026-12-16T11:00:00.000Z","malo":"x"};
 assert.deepEqual(lotesImpresion(cola),[{en:"2026-12-16T10:00:00.000Z",codigos:["LP26-60001","LP26-60002"]},{en:"2026-12-16T11:00:00.000Z",codigos:["LP26-60003"]}]);
 const m=mezclarImpresiones(new Map([["LP26-60001",{veces:3,ultima_en:"2026-12-16T09:00:00Z"}],["LP26-60009",{veces:1,ultima_en:"2026-12-15T09:00:00Z"}]]),cola);
 assert.equal(m.get("LP26-60001").veces,3);assert.equal(m.get("LP26-60001").pendiente,true);
 assert.equal(m.get("LP26-60003").veces,1);
 assert.equal(m.get("LP26-60009").pendiente,undefined);
});

function memoria(){const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};}
function cliente({impresas=[],publicadas=[],fallo=null}={}){
 const log=[];
 const q=t=>{let codigos=null;const fin=()=>Promise.resolve({data:t==="visura_p3_impresiones"?impresas.filter(f=>!codigos||codigos.includes(f.codigo)):t==="kontrola_cargas"?publicadas.filter(c=>!codigos||codigos.includes(c)).map(codigo=>({codigo})):[],error:null});
  const o={select(){return o},eq(){return o},gte(){return o},order(){return o},in(_c,v){codigos=v;return t==="kontrola_cargas"&&!v.length?fin():(t==="visura_p3_impresiones"||t==="kontrola_cargas")?fin():Promise.resolve({data:[],error:null})},limit(){return fin()}};return o;};
 return {log,client:{auth:{getUser:async()=>({data:{user:{id:"u1"}}})},from:q,
  rpc:async(n,a)=>{log.push([n,a]);if(n==="kontrola_mi_perfil")return {data:[{activo:true,rol:"operario"}],error:null};
   if(n==="visura_p3_marcar_impresas"){if(fallo)return {data:null,error:fallo};return {data:a.p_codigos.map(c=>({out_codigo:c,out_veces:1,out_ultima_en:a.p_en})),error:null};}
   return {data:null,error:Error(n)};},
  storage:{from(){return {download:async()=>({data:null,error:Error("no")})};}}}};
}

test("Impresas: se envían al servidor, salen de la cola y se leen las de otros aparatos",async()=>{
 const storage=memoria();
 const {client,log}=cliente({impresas:[{codigo:"LP26-70009",veces:2,ultima_en:"2026-12-16T08:00:00Z"}]});
 let pintado=0;
 const sync=crearSincronizacionPanel({client,getLoads:()=>[],importar:async()=>"existe",render:()=>pintado++,ahora:()=>new Date("2026-12-16T12:00:00Z"),impresiones:{storage,clave:"imp"}});
 assert.equal(sync.marcarImpresas(["LP26-70001","LP26-70002","basura"]),true);
 assert.equal(sync.impresas().get("LP26-70001").pendiente,true);
 await sync.sincronizar();
 const envios=log.filter(x=>x[0]==="visura_p3_marcar_impresas").map(x=>x[1]);
 assert.deepEqual(envios[0],{p_almacen:"COR_01_COR",p_codigos:["LP26-70001","LP26-70002"],p_en:"2026-12-16T12:00:00.000Z"});
 assert.equal(storage.getItem("imp"),"{}");
 assert.equal(sync.impresas().get("LP26-70009").veces,2);
 assert.ok(pintado>0);
 sync.detener();
});

test("Impresas: sin red quedan en la cola; un rechazo del servidor no se reintenta",async()=>{
 const storage=memoria();
 const red=cliente({fallo:Object.assign(Error("Failed to fetch"),{code:""})});
 const s1=crearSincronizacionPanel({client:red.client,getLoads:()=>[],importar:async()=>"existe",impresiones:{storage,clave:"imp"}});
 s1.marcarImpresas(["LP26-70001"]);
 await s1.sincronizar();
 assert.ok(JSON.parse(storage.getItem("imp"))["LP26-70001"]);
 assert.equal(s1.impresas().get("LP26-70001").pendiente,true);
 s1.detener();
 const rechazo=cliente({fallo:Object.assign(Error("SIN_AUTORIZACION"),{code:"42501"})});
 const s2=crearSincronizacionPanel({client:rechazo.client,getLoads:()=>[],importar:async()=>"existe",impresiones:{storage,clave:"imp"}});
 await s2.sincronizar();
 assert.equal(storage.getItem("imp"),"{}");
 s2.detener();
});

test("Impresas: el cotejo pregunta al servidor qué cargas tiene y cuáles constan impresas",async()=>{
 const {client}=cliente({publicadas:["LP26-80001","LP26-80002"],impresas:[{codigo:"LP26-80002",veces:1,ultima_en:"2026-12-16T09:00:00Z"}]});
 const sync=crearSincronizacionPanel({client,getLoads:()=>[],importar:async()=>"existe",impresiones:{storage:memoria(),clave:"imp"}});
 const r=await sync.consultarCodigos(["LP26-80001","LP26-80002","LP26-80003","x"]);
 assert.deepEqual([...r.publicadas].sort(),["LP26-80001","LP26-80002"]);
 assert.deepEqual([...r.impresas.keys()],["LP26-80002"]);
 sync.detener();
});

test("Panel: botón del Excel, marca de impresa y registro al imprimir",()=>{
 const html=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
 assert.ok(html.includes('id="excelErp"'));
 assert.ok(html.includes("import('./src/excel-panel-cargas.mjs')"));
 assert.ok(html.includes("anotarImpresas(ultimasImpresas)"));
 assert.ok(html.includes("anotarImpresas([reportId])"));
 assert.ok(html.includes("impresiones:{storage:localStorage,clave:IMPKEY}"));
 assert.ok(readFileSync(new URL("../sw.js",import.meta.url),"utf8").includes('"./src/excel-panel-cargas.mjs"'));
 const sql=readFileSync(new URL("../supabase/migrations/20261216182349_visura_p3_impresiones.sql",import.meta.url),"utf8");
 assert.ok(sql.includes("create function public.visura_p3_marcar_impresas"));
});
