import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as pdfLib from "pdf-lib";
import {agruparPorCarga,asuntoCorreo,cuerpoCorreo,nombrePdf,generarPdfFotos,tituloFoto} from "../src/correo-fotos.mjs";

const JPG=Uint8Array.from(Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=","base64"));
const foto=(codigo,linea,hora)=>({codigo,linea,sku:"A",descripcion:linea===null?"":"MAHOU → 1/3",creada_en:"2026-12-24T"+hora+":00Z",bytes:JPG});

test("Agrupa por carga, con las fotos en orden de hora",()=>{
 const g=agruparPorCarga([foto("LP26-1000",null,"10:00"),foto("LP26-1001",0,"09:00"),foto("LP26-1000",0,"08:00")]);
 assert.deepEqual(g.map(x=>x.codigo),["LP26-1001","LP26-1000"]);
 assert.deepEqual(g[1].fotos.map(tituloFoto),["MAHOU → 1/3","Palés"]);
});
test("Asunto, texto y nombre del archivo",()=>{
 const c=[{codigo:"LP26-1000",matricula:"4463MGT",fotos:[1,2],incidencias:["x"]},{codigo:"LP26-1001",fotos:[1]}];
 assert.equal(asuntoCorreo(c),"Fotos de 2 cargas");assert.equal(asuntoCorreo(c.slice(0,1)),"Fotos de la carga LP26-1000");
 assert.match(cuerpoCorreo(c),/LP26-1000 · 4463MGT · 2 fotos · 1 incidencia\n- LP26-1001 · 1 foto$/);
 assert.equal(nombrePdf(c,new Date("2026-12-24T23:30:00Z")),"Fotos_2_cargas_2026-12-25.pdf");
});
test("PDF: cada carga en su hoja, todas las fotos y textos raros sin fallar",async()=>{
 const fotos=Array.from({length:12},(_,i)=>foto("LP26-1000",i?0:null,"10:00"));
 const bytes=await generarPdfFotos([{codigo:"LP26-1000",matricula:"4463MGT",fecha:"2026-12-24",preparador:"ANA",incidencias:Array(30).fill("ARTÍCULO → raro 😀: pedido 11"),fotos},{codigo:"LP26-1001",fotos:fotos.slice(0,1)}],{pdfLib});
 const doc=await pdfLib.PDFDocument.load(bytes);
 assert.ok(doc.getPageCount()>=4);
 const imagenes=doc.context.enumerateIndirectObjects().filter(([,o])=>String(o.dict?.get?.(pdfLib.PDFName.of("Subtype")))==="/Image").length;
 assert.equal(imagenes,13);
});
test("Conectado y precargado",()=>{
 const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
 assert.ok(read("sw.js").includes('"./src/correo-fotos.mjs"'));
 assert.match(read("src/control-cargas-checklist-ui.mjs"),/id="ccCorreo"/);
});
