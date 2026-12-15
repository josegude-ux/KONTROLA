import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as pdfLib from "pdf-lib";
import {formatearRuta,extraerCabeceras,quitarDuplicados,generarPdfEtiquetas,nombreArchivoEtiquetas,partirEnLineas} from "../src/etiquetas-carga.mjs";

// Páginas sintéticas con la misma disposición que la «Hoja de carga agrupado por cliente».
const cabecera=(number,ruta,cliente,codigo,carga)=>({number,items:[
  {text:"Hoja de carga agrupado por cliente",x:23,y:32},
  {text:"Repartidor: "+ruta+" NOMBRE FICTICIO",x:522,y:70},
  {text:cliente,x:522,y:82},
  {text:"CALLE FICTICIA 1",x:522,y:94},
  {text:codigo,x:522,y:106},
  {text:"Cab carga: Preventa, "+carga,x:23,y:130},
  {text:"Fecha carga: 16/12/26",x:289,y:130}
]});
const continuacion=(number,carga)=>({number,items:[
  {text:"ZFRIO PRD0000001",x:36,y:124},{text:"Cab carga: Preventa, "+carga,x:60,y:400}
]});

test("formatea la ruta con espacio entre letras y número",()=>{
  assert.equal(formatearRuta("FC126"),"FC 126");
  assert.equal(formatearRuta("fc 7"),"FC 7");
  assert.equal(formatearRuta("R-12"),"R-12");
});

test("extrae ruta, cliente y carga solo de las páginas con cabecera",()=>{
  const pages=[cabecera(1,"FC126","CLIENTE UNO","CLI0000001","LP26-00001"),continuacion(2,"LP26-00001"),cabecera(3,"FC126","CLIENTE DOS","CLI0000002","LP26-00001")];
  const r=extraerCabeceras(pages,"a.pdf");
  assert.deepEqual(r.map(e=>[e.ruta,e.cliente,e.carga,e.codigoCliente,e.pagina]),[
    ["FC 126","CLIENTE UNO","LP26-00001","CLI0000001",1],
    ["FC 126","CLIENTE DOS","LP26-00001","CLI0000002",3]
  ]);
});

test("no repite clientes, ni dentro de un PDF ni entre varios PDF",()=>{
  const a=extraerCabeceras([cabecera(1,"FC126","UNO","CLI1","LP26-1111"),cabecera(2,"FC126","UNO","CLI1","LP26-1111"),cabecera(3,"FC126","DOS","CLI2","LP26-1111")],"a.pdf");
  const b=extraerCabeceras([cabecera(1,"FC126","UNO","CLI1","LP26-1111"),cabecera(2,"FC130","UNO","CLI1","LP26-2222")],"b.pdf");
  const {etiquetas,duplicadas}=quitarDuplicados([...a,...b]);
  assert.equal(duplicadas,2);
  assert.deepEqual(etiquetas.map(e=>e.cliente+"@"+e.carga),["UNO@LP26-1111","DOS@LP26-1111","UNO@LP26-2222"]);
  assert.equal(nombreArchivoEtiquetas(etiquetas),"Etiquetas_carga_2_cargas.pdf");
  assert.equal(nombreArchivoEtiquetas(etiquetas.slice(0,2)),"Etiquetas_carga_LP26-1111.pdf");
});

test("parte nombres largos en varias líneas",()=>{
  assert.deepEqual(partirEnLineas("FUNDACION LABORAL ELCO",10,t=>t.length),["FUNDACION","LABORAL","ELCO"]);
});

test("genera un PDF A4 con dos etiquetas por folio",async()=>{
  const etiquetas=["A","B","C"].map((c,i)=>({ruta:"FC 126",cliente:"CLIENTE "+c+" LA CORUÑA (AVDA. DE OZA)",carga:"LP26-2346"+i}));
  const bytes=await generarPdfEtiquetas(etiquetas,{pdfLib});
  const doc=await pdfLib.PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(),2);
  const {width,height}=doc.getPage(0).getSize();
  assert.equal(Math.round(width),595);assert.equal(Math.round(height),842);
  await assert.rejects(()=>generarPdfEtiquetas([],{pdfLib}));
});

test("pantalla en Preparación, varias hojas a la vez y sin escrituras en servidor",()=>{
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  const app=readFileSync(new URL("../src/app.mjs",import.meta.url),"utf8");
  const ui=readFileSync(new URL("../src/etiquetas-carga-ui.mjs",import.meta.url),"utf8");
  const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
  assert.match(html,/id="preparacionEtiquetas" type="button" class="submenu-card prepara-submenu-card v15-subprep__card/);
  assert.match(html,/id="preparacionEtiquetasView" class="view" hidden/);
  assert.match(html,/id="etiquetasArchivos" type="file" accept="application\/pdf,\.pdf" multiple/);
  assert.match(app,/preparacionEtiquetasView:"backFromPreparacionEtiquetas"/);
  assert.doesNotMatch(ui+readFileSync(new URL("../src/etiquetas-carga.mjs",import.meta.url),"utf8"),/supabase|\.insert\(|\.update\(|\.upsert\(|\.rpc\(|localStorage|indexedDB/i);
  for(const f of ["./src/etiquetas-carga.mjs","./src/etiquetas-carga-ui.mjs"])assert.ok(sw.includes(f));
});
