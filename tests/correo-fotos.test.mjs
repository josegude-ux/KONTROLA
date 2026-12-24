import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as pdfLib from "pdf-lib";
import {diasDeCargas} from "../src/control-cargas-preparacion.mjs";
import {agruparPorCarga,asuntoCorreo,cuerpoCorreo,nombrePdf,generarPdfFotos,tituloFoto,textoRevision} from "../src/correo-fotos.mjs";

const JPG=Uint8Array.from(Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=","base64"));
const foto=(codigo,linea,hora)=>({codigo,linea,sku:"A",descripcion:linea===null?"":"MAHOU → 1/3",creada_en:"2026-12-24T"+hora+":00Z",bytes:JPG});

test("Agrupa por carga, con las fotos en orden de hora",()=>{
 const g=agruparPorCarga([foto("LP26-1000",null,"10:00"),foto("LP26-1001",0,"09:00"),foto("LP26-1000",0,"08:00")]);
 assert.deepEqual(g.map(x=>x.codigo),["LP26-1001","LP26-1000"]);
 assert.deepEqual(g[1].fotos.map(tituloFoto),["MAHOU → 1/3","Palés"]);
});
test("Asunto, texto y nombre: un solo correo con todas las cargas del día",()=>{
 const c=[{codigo:"LP26-1000",matricula:"4463MGT",fecha:"2026-12-24",fotos:[1,2],incidencias:["x"],revision:{cerrada:true}},{codigo:"LP26-1001",fecha:"2026-12-24",fotos:[],incidencias:[],revision:{hechas:3,total:9}},{codigo:"LP26-1002",fecha:"2026-12-24",fotos:[]}];
 assert.equal(asuntoCorreo(c),"Cargas del 24/12/2026 (3)");assert.equal(asuntoCorreo(c.slice(0,1)),"Carga LP26-1000");
 assert.match(cuerpoCorreo(c),/3 cargas · 1 revisada · 1 con incidencias · 1 con fotos\n\nCon incidencias:\n- LP26-1000 · 4463MGT · 1 incidencia$/);
 assert.doesNotMatch(cuerpoCorreo(c),/LP26-1001/);
 assert.equal(nombrePdf(c),"Cargas_2026-12-24.pdf");
 assert.equal(nombrePdf([{codigo:"A",fotos:[]},{codigo:"B",fotos:[]}],new Date("2026-12-24T23:30:00Z")),"Cargas_2026-12-25.pdf");
 assert.deepEqual(c.map(x=>textoRevision(x.revision)),["Revisada","A medias (3/9)","Sin datos"]);
});
test("PDF: las cargas sin foto salen en la lista y no gastan hoja propia",async()=>{
 const cargas=Array.from({length:60},(_,i)=>({codigo:"LP26-"+(1000+i),matricula:"4463MGT",destino:i<50?"CORUÑA":"FERROL",preparador:"ANA",revision:{cerrada:i%2===0,hechas:0,total:5},incidencias:i%10?[]:["ARTÍCULO: pedido 11, encontrado 10"],fotos:i===3?[foto("LP26-1003",null,"10:00")]:[]}));
 const doc=await pdfLib.PDFDocument.load(await generarPdfFotos(cargas,{pdfLib}));
 assert.ok(doc.getPageCount()>=3&&doc.getPageCount()<=4,"páginas: "+doc.getPageCount());
});
test("PDF: cada carga en su hoja, todas las fotos y textos raros sin fallar",async()=>{
 const fotos=Array.from({length:12},(_,i)=>foto("LP26-1000",i?0:null,"10:00"));
 const bytes=await generarPdfFotos([{codigo:"LP26-1000",matricula:"4463MGT",fecha:"2026-12-24",preparador:"ANA",incidencias:Array(30).fill("ARTÍCULO → raro 😀: pedido 11"),fotos},{codigo:"LP26-1001",fotos:fotos.slice(0,1)}],{pdfLib});
 const doc=await pdfLib.PDFDocument.load(bytes);
 assert.ok(doc.getPageCount()>=4);
 const imagenes=doc.context.enumerateIndirectObjects().filter(([,o])=>String(o.dict?.get?.(pdfLib.PDFName.of("Subtype")))==="/Image").length;
 assert.equal(imagenes,13);
});
test("El correo se abre con el último día trabajado, sea la hora que sea",()=>{
 const l=(id,date)=>({id,date}),hecha=new Set(["b1","c1"]);
 const cargas=[l("a1","22/12/2026"),l("b1","23/12/2026"),l("b2","23/12/2026"),l("c1","24/12/2026"),l("c2","24/12/2026"),l("x","")];
 const ver=(extra,hoy,h=hecha)=>diasDeCargas([...cargas,...extra],c=>h.has(c.id),hoy);
 // 24/12 por la tarde: el día de trabajo ya es el 25 (festivo, sin cargas).
 assert.equal(ver([],"2026-12-25").elegido,"2026-12-24");
 assert.deepEqual(ver([],"2026-12-25").dias[0],{dia:"2026-12-24",codigos:["c1","c2"]});
 // Las del lunes ya importadas pero sin empezar no cambian el día; al empezar la primera, sí.
 assert.equal(ver([l("d1","28/12/2026")],"2026-12-25").elegido,"2026-12-24");
 assert.equal(ver([l("d1","28/12/2026")],"2026-12-25",new Set(["c1","d1"])).elegido,"2026-12-28");
 // Sin ninguna trabajada: la última fecha hasta el día de trabajo. Sin cargas: vacío.
 assert.equal(ver([l("d1","28/12/2026")],"2026-12-25",new Set()).elegido,"2026-12-24");
 assert.deepEqual(diasDeCargas([],()=>true),{dias:[],elegido:""});
});
test("Conectado y precargado",()=>{
 const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
 assert.ok(read("sw.js").includes('"./src/correo-fotos.mjs"'));
 assert.match(read("src/control-cargas-checklist-ui.mjs"),/id="ccCorreo"/);
});
