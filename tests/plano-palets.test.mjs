import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PLANOS,colocar,planoDe,hojaPlanoPalets,normalizarMatricula} from "../src/plano-palets.mjs";
const conMatricula=PLANOS.map((p,i)=>({...p,matriculas:["000"+i+" XXX"]}));

test("sin plano para la matrícula no se imprime nada",()=>{
 for(const matricula of ["","9999ZZZ",null])assert.equal(hojaPlanoPalets({matricula},conMatricula),"");
});
test("los dibujos de Jose: 8 numerados y 9 de dos tamaños, con todas las cargas del camión",()=>{
 const ocho=hojaPlanoPalets({matricula:"0000-xxx",repartidores:["ANA","ANA"],cargas:["LP26-1","LP26-2"]},conMatricula);
 assert.equal(ocho.match(/class="pale"/g).length,8);assert.match(ocho,/>8<\/text>/);
 assert.match(ocho,/CARGAS<\/small><b>LP26-1, LP26-2</);assert.match(ocho,/<b>ANA</);assert.match(ocho,/8 × Americano 120 × 100/);assert.doesNotMatch(ocho,/Europeo/);
 const nueve=hojaPlanoPalets({matricula:"0001XXX",repartidores:["<b>"]},conMatricula);
 assert.equal(nueve.match(/class="pale"/g).length,9);assert.match(nueve,/4 × Americano/);assert.match(nueve,/5 × Europeo/);
 assert.match(nueve,/&#60;b&#62;/);
});
test("cada palé cabe en su camión, ninguno se pisa y ninguna matrícula se repite",()=>{
 for(const plano of PLANOS){const {largo,ancho,pales}=colocar(plano);pales.forEach((p,i)=>{
  // A escala: siempre 120 × 100 o 120 × 80, solo cambia el giro.
  assert.deepEqual([p.w,p.h].sort((a,b)=>b-a),p.tipo==="americano"?[120,100]:[120,80]);
  assert.ok(p.x>=0&&p.y>=0&&p.x+p.w<=largo&&p.y+p.h<=ancho,plano.nombre+" palé "+(i+1));
  for(const q of pales.slice(i+1))assert.ok(p.x+p.w<=q.x||q.x+q.w<=p.x||p.y+p.h<=q.y||q.y+q.h<=p.y,plano.nombre+" se pisan");
 });}
 const todas=PLANOS.flatMap(p=>p.matriculas.map(normalizarMatricula));
 assert.equal(new Set(todas).size,todas.length);
 for(const m of todas)assert.ok(planoDe(m));
});
test("el módulo se guarda para usarlo sin conexión",()=>{
 assert.ok(readFileSync(new URL("../sw.js",import.meta.url),"utf8").includes('"./src/plano-palets.mjs"'));
});
