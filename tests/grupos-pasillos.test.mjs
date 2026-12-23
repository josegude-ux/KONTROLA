import test from "node:test";
import assert from "node:assert/strict";
import {agruparPasillos,ordenFormatos,GRUPOS} from "../src/grupos-pasillos.mjs";
const sumar=lista=>{const t={};for(const u of lista)for(const [k,n] of Object.entries(u))t[k]=(t[k]||0)+n;return t;};

test("agrupa y renombra como pidió Jose, con cajas y botellas separadas",()=>{
 const filas=agruparPasillos({A:{CAJA:28},B:{CAJA:7},C:{CAJA:1},E:{CAJA:2},F:{CAJA:15,ESTUCHE:6},G:{CAJA:2},H:{CAJA:7},I:{CAJA:23},J:{BOTELLA:7,CAJA:11},K:{BOTELLA:79,CAJA:1},L:{CAJA:8,PACK:1},T:{BARRIL:6}});
 assert.deepEqual(filas.map(f=>[f.nombre,f.unidades]),[["RETORNABLE",{CAJA:36}],["NR",{CAJA:2}],["AGUA NO RETORNABLE",{CAJA:15,ESTUCHE:6}],["REFRESCO NO RETORNABLE",{CAJA:9}],["VINO",{CAJA:34,BOTELLA:7}],["DESTILADOS",{BOTELLA:79,CAJA:1}],["BARRILES",{BARRIL:6}],["LECHE",{CAJA:8,PACK:1}]]);
});
test("lo que Jose no nombró sale en su propia línea y los totales cuadran",()=>{
 const pasillos={W:{BOTELLA:1},D:{CAJA:3},"SIN UBICACIÓN":{GAS:2},"FRÍO":{KG:4},A:{CAJA:5},E:{CAJA:0}};
 const filas=agruparPasillos(pasillos);
 assert.deepEqual(filas.map(f=>f.nombre),["RETORNABLE","PASILLO D","PASILLO W","FRÍO","SIN UBICACIÓN"]);
 assert.deepEqual(sumar(filas.map(f=>f.unidades)),{CAJA:8,BOTELLA:1,GAS:2,KG:4});
 assert.deepEqual(filas[0].pasillos,["A"]);
});
test("ningún pasillo está en dos grupos; cajas y botellas van primero",()=>{
 const todos=GRUPOS.flatMap(g=>g.pasillos);assert.equal(new Set(todos).size,todos.length);
 assert.deepEqual(["PACK","BARRIL","BOTELLA","BOLSA","CAJA"].sort(ordenFormatos),["CAJA","BOTELLA","BARRIL","BOLSA","PACK"]);
});
