import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as pdfLib from "pdf-lib";
import {extraerLineasKg,resumenKilos,htmlListadoKilos,generarPdfListadoKilos,esUnidadKg} from "../src/etiquetas-carga.mjs";

// Disposición real de la «Hoja de carga agrupado por cliente» (coordenadas de PDF.js, y hacia abajo).
const columnas=y=>[{text:"Descripción",x:156,y},{text:"Nº lote",x:407,y},{text:"Total",x:591,y:y-10},{text:"Prevista",x:619,y},{text:"Cód. ud.1",x:745,y}];
const linea=(y,sku,desc,qty,ud)=>[{text:"ZFRIO "+sku,x:36,y},{text:desc,x:156,y:y-1},{text:qty,x:600,y},{text:ud,x:725,y}];
const cliente=(number,nombre,codigo,carga,filas)=>({number,items:[
  {text:"Repartidor: FC126 NOMBRE FICTICIO",x:522,y:70},{text:nombre,x:522,y:82},{text:codigo,x:522,y:106},
  {text:"Cab carga: Preventa, "+carga,x:23,y:130},...columnas(179),...filas,{text:"TOTAL:",x:466,y:496}]});

test("reconoce la unidad kilogramo en sus formas",()=>{
  for(const t of ["KG","kg","KGS","KILO","KILOS","KILOGRAMO","Kilogramos"])assert.ok(esUnidadKg(t),t);
  for(const t of ["UD","CAJA","PACK","PIEZA",""])assert.ok(!esUnidadKg(t),t);
});

test("saca solo las líneas en KG, con referencia, kilos decimales y carga; una línea por cliente; sin devoluciones",()=>{
  const pages=[
    cliente(1,"CLIENTE A","CLI001","LP26-23642",[...linea(210,"PRD0014634","YOGUR FICTICIO PACK","2","PACK"),...linea(227,"PRD0008131","QUESO BARRA /KG","9,34","KG")]),
    cliente(2,"CLIENTE B","CLI002","LP26-23642",[...linea(210,"PRD0008131","QUESO BARRA /KG","4,206","KG"),...linea(227,"PRD0016115","DEV. QUESO KG","-3","KG")]),
    // Página de continuación del cliente B (sin «Repartidor:»).
    {number:3,items:[...columnas(93),...linea(124,"PRD0014631","QUESO SANDW. BARRA KG","191,18","KG"),{text:"TOTAL:",x:466,y:496}]}
  ];
  const lineas=extraerLineasKg(pages,"a.pdf");
  assert.deepEqual(lineas.map(l=>[l.referencia,l.kilos,l.carga,l.cliente]),[
    ["PRD0008131",9.34,"LP26-23642","CLIENTE A"],["PRD0008131",4.206,"LP26-23642","CLIENTE B"],
    ["PRD0016115",-3,"LP26-23642","CLIENTE B"],["PRD0014631",191.18,"LP26-23642","CLIENTE B"]]);
  // El mismo PDF importado dos veces no duplica kilos.
  const r=resumenKilos([...lineas,...extraerLineasKg(pages,"a.pdf")]);
  assert.equal(r.devoluciones,1);
  assert.equal(r.cargas.length,1);
  // Una línea por cliente y referencia.
  assert.deepEqual(r.cargas[0].referencias.map(x=>[x.cliente,x.referencia,x.kilos]),[["CLIENTE A","PRD0008131",9.34],["CLIENTE B","PRD0008131",4.206],["CLIENTE B","PRD0014631",191.18]]);
  assert.equal(r.cargas[0].totalKilos,204.726);
});

test("listado imprimible y PDF",async()=>{
  const r=resumenKilos([{carga:"LP26-1",ruta:"FC 126",cliente:"<X>",referencia:"PRD0000001",descripcion:"QUESO <B>",kilos:2.5}]);
  const html=htmlListadoKilos(r);
  assert.match(html,/LP26-1/);assert.match(html,/2,5/);assert.match(html,/QUESO &lt;B&gt;/);
  assert.match(htmlListadoKilos(resumenKilos([])),/No hay ninguna línea en kilogramos/);
  const doc=await pdfLib.PDFDocument.load(await generarPdfListadoKilos(r,{pdfLib}));
  assert.equal(doc.getPageCount(),1);
});

test("botones del listado de kilos en la pantalla de etiquetas",()=>{
  const index=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  assert.match(index,/id="etiquetasKilos"/);assert.match(index,/id="etiquetasKilosPdf"/);
});
