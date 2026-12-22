// Las cargas de lácteos van aparte en los informes de estadísticas (Jose, 22/12/2026).
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {leerCodigosLacteos} from "../src/informe-lacteos.mjs";
import {resumenConLacteos,leerAcumulado,leerErrores,restarPeriodos,informeHTML,informePDF} from "../src/informe-preparadores.mjs";
import {resumenCierre,cierreHTML} from "../src/cierre-dia.mjs";

const p=(description,unit,qty)=>({description,unit,qty});
const cargas=[
 {codigo:"LP26-23001",peso_kg:3000,productos:[p("CERVEZA FICTICIA","CAJA",80)]},
 {codigo:"LP26-23002",peso_kg:1000,productos:[p("CERVEZA FICTICIA","CAJA",20)]},
 {codigo:"LP26-23003",peso_kg:200,productos:[p("YOGUR FICTICIO","CAJA",30),p("NATA FICTICIA","CAJA",10)]},
];
const preparacion=[["LP26-23001","EIROA"],["LP26-23002","FRAN"],["LP26-23003","FRAN"]].map(([codigo,operario_nombre])=>({codigo,estado:"finalizada",operario_nombre}));
const LACTEAS=new Set(["LP26-23003"]);

// Servidor simulado: tablas con filtros y paginación, y las dos funciones de informe con p_excluir.
function servidor(tablas,llamadas=[]){
 return {llamadas,
  from(tabla){
   let filas=tablas[tabla]||[];
   const q={select:()=>q,eq:(k,v)=>{filas=filas.filter(f=>f[k]===undefined||f[k]===v);return q;},in:(k,v)=>{filas=filas.filter(f=>v.includes(f[k]));return q;},
    gte:(k,v)=>{filas=filas.filter(f=>f[k]>=v);return q;},lte:(k,v)=>{filas=filas.filter(f=>f[k]<=v);return q;},order:()=>q,limit:()=>q,
    range:async(a,b)=>{llamadas.push([tabla,a]);return {data:filas.slice(a,b+1),error:null};},then:(ok,mal)=>Promise.resolve({data:filas,error:null}).then(ok,mal)};
   return q;
  },
  async rpc(nombre,{p_excluir}){
   const vale=tablas.trabajo.filter(t=>!p_excluir.includes(t.codigo)),m=new Map();
   for(const t of vale){const a=m.get(t.nombre)||{nombre:t.nombre};for(const [k,v] of Object.entries(t))if(!["nombre","codigo"].includes(k))a[k]=(a[k]||0)+v;m.set(t.nombre,a);}
   return {data:[...m.values()],error:null};
  }};
}

test("lee del servidor las cargas de lácteos por mercancía o por hoja subida, sin cortarse en la primera página",async()=>{
 const muchas=Array.from({length:501},(_,i)=>({codigo:"LP26-"+(30000+i),fecha:"2026-12-20",productos:[p("CERVEZA FICTICIA","CAJA",1)]}));
 muchas[500].productos=[p("YOGUR FICTICIO","CAJA",1)];
 const s=servidor({kontrola_cargas:[...muchas,{codigo:"LP26-1",fecha:"2025-12-31",productos:[p("YOGUR FICTICIO","CAJA",1)]}],visura_lacteos_hojas:[{codigo:"LP26-30003",fecha:"2026-12-20"}]});
 assert.deepEqual([...await leerCodigosLacteos(s,{almacen:"COR_01_COR",desde:"2026-01-01",hasta:"2026-12-31"})].sort(),["LP26-30003","LP26-30500"]);
 assert.equal((await leerCodigosLacteos(s,{almacen:"COR_01_COR",codigos:[]})).size,0);
});

test("informe del día: los lácteos no entran en totales ni porcentajes del resto",()=>{
 const r=resumenConLacteos({dia:"2026-12-22",cargas,preparacion,lacteas:LACTEAS});
 assert.deepEqual(r.filas.map(f=>[f.nombre,f.pct]),[["EIROA",80],["FRAN",20]]);
 assert.equal(r.total.bultos,100);assert.equal(r.total.kg,4000);
 assert.deepEqual(r.lacteos.filas.map(f=>[f.nombre,f.bultos,f.pct]),[["FRAN",40,100]]);
 const html=informeHTML(r),[antes,despues]=html.split('ip-bloque">Lácteos<');
 assert.ok(antes.includes("80,0 %")&&!antes.includes("100,0 %"));assert.ok(despues.includes("100,0 %"));
});

test("acumulado y errores: resto + lácteos suman lo mismo que antes",async()=>{
 const t=(codigo,nombre,cajas,lineas,errores)=>({codigo,nombre,cargas:1,kg:10.1,cajas,botellas:0,barriles:0,otros:0,lineas,errores,sin_existencias:0});
 const s=servidor({trabajo:[t("LP26-23001","EIROA",80,10,1),t("LP26-23002","FRAN",20,5,0),t("LP26-23003","FRAN",40,2,1)],
  kontrola_cargas:[{codigo:"LP26-23001",fecha:"2026-12-22"},{codigo:"LP26-23003",fecha:"2026-12-22"}],
  visura_p3_errores:[{codigo:"LP26-23001",preparador_nombre:"EIROA"},{codigo:"LP26-23003",preparador_nombre:"FRAN"}]});
 const args={almacen:"COR_01_COR",dia:"2026-12-22",excluir:new Set(),lacteas:LACTEAS};
 const a=await leerAcumulado(s,args);
 assert.deepEqual(a.resto.periodos.map(x=>x.total),[100,100]);assert.deepEqual(a.lacteos.periodos.map(x=>x.total),[40,40]);
 assert.deepEqual(a.lacteos.filas.map(f=>f.nombre),["FRAN"],"quien no preparó lácteos no sale");
 const e=await leerErrores(s,args);
 assert.equal(e.resto.periodos[0].errores,1);assert.equal(e.lacteos.periodos[0].errores,1);assert.equal(e.lacteos.periodos[0].lineas,2);
 assert.deepEqual(e.lacteos.detalle.map(d=>d.codigo),["LP26-23003"]);assert.deepEqual(e.resto.detalle.map(d=>d.codigo),["LP26-23001"]);
 const sin=await leerAcumulado(s,{...args,lacteas:new Set()});
 assert.equal(sin.resto.periodos[0].total,140);assert.equal(sin.lacteos.filas.length,0);
});
test("restar no deja restos de decimales",()=>{
 assert.deepEqual(restarPeriodos([{filas:[{nombre:"A",cargas:3,kg:0.3}]}],[{filas:[{nombre:"A",cargas:3,kg:0.1+0.2}]}])[0].filas,[]);
});

test("PDF: incluye el apartado de lácteos aunque el resto esté vacío",()=>{
 const textos=[];
 class FakePDF{constructor(){return new Proxy(this,{get:(t,k)=>k==="splitTextToSize"?s=>[String(s)]:(...a)=>{if(k==="text")textos.push(String(a[0]));return t;}});}}
 informePDF(FakePDF,resumenConLacteos({dia:"2026-12-22",cargas:cargas.slice(2),preparacion,lacteas:LACTEAS}));
 assert.ok(textos.indexOf("Lácteos")>textos.indexOf("Todavía no hay cargas empezadas en este día de trabajo."));
 assert.ok(textos.indexOf("FRAN")>textos.indexOf("Lácteos"));
});

test("cierre del día: lácteos contados aparte, pero visibles en lo que falta",()=>{
 const r=resumenCierre({dia:"2026-12-22",ruta:"CORUÑA",cargas:cargas.map(c=>({codigo:c.codigo})),servidor:{lacteas:LACTEAS}});
 assert.equal(r.totales.cargas,2);assert.equal(r.totalesLacteos.cargas,1);
 assert.deepEqual(r.cargasLacteos.map(c=>c.codigo),["LP26-23003"]);
 assert.equal(r.pendientes.sinControlar.length,3);
 const html=cierreHTML(r);
 assert.ok(html.includes("Lácteos, aparte: 1 carga ·")&&html.includes("<h3>Lácteos (1)</h3>")&&html.includes(" · lácteos</li>"));
 assert.equal(resumenCierre({cargas:[{codigo:"LP26-23003",lacteos:true}]}).totalesLacteos.cargas,1,"sin servidor vale lo del aparato");
});

test("panel: las estadísticas locales separan los lácteos y el informe usa la lista del servidor",()=>{
 const page=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
 assert.ok(page.includes('id="statsTipo"')&&page.includes("esCargaDeLacteos(r)!==soloLacteos"));
 assert.ok(page.includes("mod.resumenConLacteos({dia,...datos,lacteas,"));
});
