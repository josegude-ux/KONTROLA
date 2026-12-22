import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {cabeceraImpresion,letraQueCabe} from "../src/cabecera-impresion.mjs";
const html=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
const medir=(t,px)=>t.length*px*.72; // aproximación de Arial negrita en mayúsculas
const carga={repartidor:"SERGIO",matricula:"0000AAA",destino:"CORUÑA"};

test("los rótulos no se salen del folio y la hoja original baja para hacerles hueco",()=>{
 assert.doesNotMatch(html,/top:-5mm/);
 assert.match(html,/pg\.style\.paddingTop=rotulos\.huecoMm\+'mm'/);
 for(const observaciones of ["","CENTRO 2*"]){const r=cabeceraImpresion({...carga,observaciones},medir);assert.equal(r.huecoMm+r.altoHojaMm,269);}
});

test("0.3.130: observaciones en grande, sin quitar repartidor, matrícula ni destino",()=>{
 const r=cabeceraImpresion({...carga,observaciones:" CENTRO  2* <b> "},medir);
 assert.match(r.html,/SERGIO: 0000AAA/);assert.match(r.html,/DESTINO: CORUÑA/);
 assert.match(r.html,/franja-observaciones[^>]*font-size:42px">CENTRO 2\* &#60;b&#62;</);
});

test("0.3.130: sin observaciones no hay franja y la hoja queda como antes",()=>{
 for(const observaciones of [null,undefined,"  "]){
  const r=cabeceraImpresion({...carga,observaciones},medir);
  assert.doesNotMatch(r.html,/franja-observaciones/);assert.equal(r.huecoMm,10);assert.equal(r.altoHojaMm,259);
 }
});

test("0.3.130: un nombre largo encoge la letra en vez de cortar la matrícula",()=>{
 const r=cabeceraImpresion({...carga,repartidor:"REPARTIDOR FICTICIO DE NOMBRE LARGO"},medir);
 assert.match(r.html,/REPARTIDOR FICTICIO DE NOMBRE LARGO: 0000AAA</);
 assert.doesNotMatch(r.html,/ellipsis/);
 assert.ok(Number(r.html.match(/etiqueta-repartidor.*?font-size:([\d.]+)px/)[1])<18);
 assert.equal(letraQueCabe("ABC",1000,{max:22,min:9,medir}),22);
});

test("0.3.97: «Huecos» (u otra palabra sin números) no se imprime como matrícula",()=>{
 const linea=html.split("\n").find(l=>l.startsWith("const plateOf="));
 const plateOf=new Function("return "+linea.slice("const plateOf=".length).replace(/;$/,""))();
 assert.equal(plateOf({plate:"Huecos",truck:"CRALM"}),"");
 assert.equal(plateOf({plate:"2554JRM"}),"2554JRM");
 assert.equal(plateOf({plate:"",truck:"CR4528MGC"}),"4528MGC");
});
