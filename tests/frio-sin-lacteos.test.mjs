// Las cargas de lácteos no entran en «Frío del día» (Jose, 22/12/2026).
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {esCargaDeLacteos} from "../src/informe-lacteos.mjs";

const p=(description,qty=1)=>({description,qty,location:"ZFRIO"});
const YOGUR=p("YOGUR FICTICIO PACK 8U"),NATA=p("NATA FICTICIA BRIK 1L"),JAMON=p("JAMON FICTICIO /KG"),CERVEZA=p("CERVEZA FICTICIA CAJA 24U"),MANTEQUILLA=p("MANTEQUILLA FICTICIA 1KG");

test("más de la mitad de las referencias son lácteos: es carga de lácteos, sea quien sea el repartidor",()=>{
  assert.equal(esCargaDeLacteos({products:[YOGUR,NATA,CERVEZA]}),true);
  assert.equal(esCargaDeLacteos({repartidorCodigo:"CC100",products:[YOGUR,NATA]}),true);
});
test("carga normal con algo de lácteos y embutido: sigue contando en el frío",()=>{
  assert.equal(esCargaDeLacteos({products:[CERVEZA,CERVEZA,JAMON,MANTEQUILLA]}),false);
  assert.equal(esCargaDeLacteos({products:[JAMON,MANTEQUILLA]}),false,"justo la mitad no basta");
});
test("repartidor de lácteos: basta con que lleve alguno",()=>{
  for(const repartidorCodigo of ["FC121","FC126","FC127","FC141","FC146"])
    assert.equal(esCargaDeLacteos({repartidorCodigo,products:[CERVEZA,CERVEZA,YOGUR]}),true,repartidorCodigo);
  assert.equal(esCargaDeLacteos({repartidorCodigo:"FC126",products:[JAMON]}),false,"sin lácteos es una carga normal");
  assert.equal(esCargaDeLacteos({repartidorCodigo:"CF102",products:[CERVEZA,CERVEZA,YOGUR]}),false);
});
test("las líneas a cero no cuentan y sin productos no es de lácteos",()=>{
  assert.equal(esCargaDeLacteos({products:[p("DEV. YOGUR FICTICIO",0),p("DEV. YOGUR FICTICIO",0),JAMON]}),false);
  assert.equal(esCargaDeLacteos({products:[]}),false);assert.equal(esCargaDeLacteos({}),false);assert.equal(esCargaDeLacteos(null),false);
});
test("el panel quita los lácteos de la lista común de fichas, listado y contador, y avisa de cuáles",()=>{
  const panel=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
  assert.ok(panel.includes("function cargasFrioDelDia(){return cargasDelDiaYRuta().filter(r=>!esCargaDeLacteos(r));}"));
  assert.ok(panel.includes("function lacteosFueraDelFrio(){return cargasDelDiaYRuta().filter(r=>r.cold?.length&&esCargaDeLacteos(r));}"));
  assert.ok(panel.includes("' Lácteos, fuera del frío: '"));
  assert.ok(panel.includes("repartidorCodigo:"),"el código del repartidor se guarda al leer el PDF");
});
