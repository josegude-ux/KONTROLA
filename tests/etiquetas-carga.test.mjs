import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as pdfLib from "pdf-lib";
import {formatearRuta,extraerCabeceras,quitarDuplicados,generarPdfEtiquetas,nombreArchivoEtiquetas,partirEnLineas,htmlEtiquetas} from "../src/etiquetas-carga.mjs";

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

// «Hoja de carga» vertical: sin cliente; el texto central es «Observaciones:».
const vertical=(number,ruta,obs,carga)=>({number,items:[
  {text:"Hoja de carga",x:25,y:32},
  {text:"Carga: Preventa, "+carga,x:27,y:102},
  {text:"Camión: CR0000AAA FICTICIO",x:27,y:114},
  {text:"Repartidor: "+ruta+" NOMBRE FICTICIO",x:27,y:126},
  {text:"Nº visitas:",x:27,y:136},
  {text:"Almacén: COR_01_COR",x:27,y:152},
  {text:"Observaciones: "+obs,x:184,y:152}
]});
const firmas=(number,carga)=>({number,items:[{text:"Repartidor",x:31,y:169},{text:"Carga: Preventa, "+carga,x:31,y:142}]});

test("hoja vertical: una etiqueta por carga con ruta, observaciones y carga",()=>{
  const r=extraerCabeceras([vertical(1,"FC146","AMASARTE 146","LP26-23480"),firmas(2,"LP26-23480")],"v.pdf");
  assert.deepEqual(r.map(e=>[e.ruta,e.cliente,e.carga,e.tipo]),[["FC 146","AMASARTE 146","LP26-23480","vertical"]]);
  const sinObs=extraerCabeceras([vertical(1,"FC146","","LP26-23481")]);
  assert.equal(sinObs[0].cliente,"");
  const mezcla=quitarDuplicados([...r,...r,...extraerCabeceras([cabecera(1,"FC126","UNO","CLI1","LP26-1111")])]);
  assert.equal(mezcla.etiquetas.length,2);assert.equal(mezcla.duplicadas,1);
});

test("etiqueta sin observaciones se genera con ruta y carga",async()=>{
  const bytes=await generarPdfEtiquetas([{ruta:"FC 146",cliente:"",carga:"LP26-23481"}],{pdfLib});
  assert.equal((await pdfLib.PDFDocument.load(bytes)).getPageCount(),1);
});

test("impresión directa: HTML A4 con 2 etiquetas por folio y texto escapado",()=>{
  const html=htmlEtiquetas([
    {ruta:"FC 126",cliente:"<b>UNO</b> & CIA",carga:"LP26-1"},
    {ruta:"FC 126",cliente:"DOS",carga:"LP26-1"},
    {ruta:"FC 146",cliente:"",carga:"LP26-2"}
  ]);
  assert.equal((html.match(/class="folio"/g)||[]).length,2);
  assert.match(html,/@page\{size:A4 portrait/);
  assert.match(html,/&lt;B&gt;UNO&lt;\/B&gt; &amp; CIA/);
  assert.doesNotMatch(html,/<b>UNO/);
  const ui=readFileSync(new URL("../src/etiquetas-carga-ui.mjs",import.meta.url),"utf8");
  const page=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  assert.match(page,/id="etiquetasImprimir" type="button" class="primary" disabled>Imprimir etiquetas</);
  assert.match(ui,/win\.print\(\)/);
  assert.match(ui,/navigator\.share\(/);
});
