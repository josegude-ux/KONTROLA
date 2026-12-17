import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resumenPreparadores,bultosPorTipo,informeHTML,informePDF,SIN_PREPARADOR,periodosAcumulado,resumenAcumulado,acumuladoHTML} from "../src/informe-preparadores.mjs";

const P=(unit,qty)=>({unit,qty});
const cargas=[
 {codigo:"LP26-23001",peso_kg:3000,productos:[P("CAJA",60),P("BOTELLA",30),P("BARRIL",4),P("PACK",2),P("KG",3.5)]},
 {codigo:"LP26-23002",peso_kg:1000,productos:[P("CAJA",20),P("BOTELLA",10)]},
 {codigo:"LP26-23003",peso_kg:2000,productos:[P("CAJA",50),P("PALET",2)]},
 {codigo:"LP26-23004",peso_kg:1500,productos:[P("CAJA",24)]},
 {codigo:"LP26-23005",peso_kg:900,productos:[P("CAJA",10)]},
 {codigo:"LP26-23001",peso_kg:3000,productos:[P("CAJA",999)]},
];
const preparacion=[
 {codigo:"LP26-23001",estado:"finalizada",operario_nombre:"RIVADAS",actualizado_en:"2026-12-17T01:00:00Z"},
 {codigo:"LP26-23002",estado:"en_preparacion",operario_nombre:"RIVADAS",actualizado_en:"2026-12-17T02:00:00Z"},
 {codigo:"LP26-23003",estado:"finalizada",operario_nombre:"FRAN",actualizado_en:"2026-12-17T01:00:00Z"},
 {codigo:"LP26-23004",estado:"finalizada",operario_nombre:null,actualizado_en:"2026-12-17T01:00:00Z"},
 {codigo:"LP26-23005",estado:"sin_iniciar",operario_nombre:null,actualizado_en:"2026-12-17T01:00:00Z"},
];

test("Bultos por tipo: kilos a granel y palés no son bultos",()=>{
 assert.deepEqual(bultosPorTipo(cargas[0].productos),{cajas:60,botellas:30,barriles:4,otros:2,bultos:96});
 assert.equal(bultosPorTipo(cargas[2].productos).bultos,50);
});

test("Informe de preparadores: suma por preparador, % sobre bultos y «Sin preparador» al final",()=>{
 const r=resumenPreparadores({dia:"2026-12-17",cargas,preparacion,mixtas:new Set(["LP26-23003"])});
 assert.deepEqual(r.filas.map(f=>f.nombre),["RIVADAS","FRAN",SIN_PREPARADOR]);
 const riv=r.filas[0];
 assert.equal(riv.cargas,2);assert.equal(riv.enCurso,1);assert.equal(riv.kg,4000);
 assert.equal(riv.cajas,80);assert.equal(riv.botellas,40);assert.equal(riv.barriles,4);assert.equal(riv.bultos,126);
 assert.equal(r.total.bultos,200);assert.equal(r.total.cargas,4,"sin duplicados ni sin empezar");
 assert.equal(r.sinEmpezar,1);
 assert.equal(Math.round(r.filas.reduce((t,f)=>t+f.pct,0)),100);
 assert.equal(r.filas[1].mixtas,1);
 const html=informeHTML(r);
 for(const t of ["RIVADAS","63,0 %","TOTAL","Sin preparador","sin elegir preparador","todo el camión","sin empezar no cuenta"])assert.ok(html.includes(t),t);
});

test("Solo Coruña: las cargas de Ferrol no cuentan",()=>{
 const r=resumenPreparadores({dia:"2026-12-17",cargas,preparacion,ferrol:new Set(["LP26-23003"])});
 assert.deepEqual(r.filas.map(f=>f.nombre),["RIVADAS",SIN_PREPARADOR]);
 assert.equal(r.total.bultos,150);assert.equal(r.deFerrol,1);
 const html=informeHTML(r);
 assert.ok(html.includes("Solo cargas de Coruña")&&html.includes("1 carga de Ferrol no cuenta"));
});

test("Informe vacío y sin servidor no falla",()=>{
 const r=resumenPreparadores({dia:"2026-12-17",sinServidor:"Sin conexión"});
 assert.equal(r.filas.length,0);
 assert.ok(informeHTML(r).includes("Sin conexión"));
});

test("PDF del informe se genera con jsPDF simulado",()=>{
 const llamadas=[];
 class FakePDF{constructor(){return new Proxy(this,{get:(t,k)=>k==="splitTextToSize"?(s)=>[String(s)]:(...a)=>{llamadas.push([k,...a]);return t;}});}}
 const r=resumenPreparadores({dia:"2026-12-17",cargas,preparacion});
 informePDF(FakePDF,r);
 assert.ok(llamadas.some(([k,v])=>k==="text"&&v==="RIVADAS"));
});

test("Panel: botón e informe solo para responsable y administración",()=>{
 const page=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
 assert.match(page,/class="solo-control btn light hidden" type="button" id="openPreparadores"/);
 assert.ok(page.includes("$('openPreparadores').classList.remove('hidden')"));
 assert.ok(page.includes("import('./src/informe-preparadores.mjs')"));
 assert.ok(page.includes("operatingP3Route(r)==='FERROL'")&&page.includes("mixtas,ferrol,sinServidor"));
 assert.ok(readFileSync(new URL("../sw.js",import.meta.url),"utf8").includes('"./src/informe-preparadores.mjs"'));
});

test("Acumulado: semana desde el lunes, mes y año naturales",()=>{
 assert.deepEqual(periodosAcumulado("2026-12-17").map(p=>[p.clave,p.desde,p.hasta]),[["semana","2026-12-14","2026-12-17"],["mes","2026-12-01","2026-12-17"],["anio","2026-01-01","2026-12-17"]]);
 assert.equal(periodosAcumulado("2027-01-03")[0].desde,"2026-12-28","domingo: semana del lunes anterior");
 assert.equal(periodosAcumulado("2027-01-04")[2].desde,"2027-01-01","el año 2027 empieza limpio");
});

test("Acumulado: % de bultos por periodo y «Sin preparador» al final",()=>{
 const f=(nombre,cajas,botellas=0)=>({nombre,cargas:1,kg:100,cajas,botellas,barriles:0,otros:0});
 const a=resumenAcumulado([
  {clave:"semana",etiqueta:"Semana",desde:"2026-12-14",hasta:"2026-12-17",filas:[f("FRAN",30),f("",10),f("EIROA",60)]},
  {clave:"anio",etiqueta:"Año 2026",desde:"2026-01-01",hasta:"2026-12-17",filas:[f("FRAN",100,100),f("",10),f("EIROA",90)]},
 ]);
 assert.deepEqual(a.filas.map(x=>x.nombre),["FRAN","EIROA",SIN_PREPARADOR]);
 assert.equal(Math.round(a.filas[0].valores[0].pct),30);assert.equal(Math.round(a.filas[0].valores[1].pct),67);
 assert.equal(a.periodos[1].total,300);
 const html=acumuladoHTML(a);
 assert.ok(html.includes("Acumulado (% de bultos)")&&html.includes("Año 2026")&&html.includes("desde 14/12"));
 assert.ok(acumuladoHTML({error:"sin función"}).includes("sin función"));
});

test("Acumulado: función del servidor de solo lectura y destino guardado al registrar la carga",()=>{
 const sql=readFileSync(new URL("../supabase/migrations/20261217140000_visura_p3_informe_preparadores.sql",import.meta.url),"utf8");
 assert.match(sql,/create function public\.visura_p3_informe_preparadores/);
 assert.ok(!/\b(insert|update|delete|alter|drop)\b/i.test(sql.replace(/--.*$/gm,"")),"solo lectura");
 assert.ok(sql.includes("kontrola_puede_almacen")&&sql.includes("<>'FERROL'"));
 const t=readFileSync(new URL("../src/prueba3-tiempos.mjs",import.meta.url),"utf8");
 assert.ok(t.includes("ruta:String(operatingP3Route(r)||r.route||r.ruta||\"\").slice(0,120)"));
});
