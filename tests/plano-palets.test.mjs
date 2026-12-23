import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PLANOS,colocar,planoDe,hojaPlanoPalets,normalizarMatricula} from "../src/plano-palets.mjs";
const conMatricula=PLANOS.map((p,i)=>({...p,imagen:null,matriculas:["000"+i+" XXX"]}));

test("sin plano para la matrícula no se imprime nada",()=>{
 for(const matricula of ["","9999ZZZ",null])assert.equal(hojaPlanoPalets({matricula},conMatricula),"");
});
test("IVECO Eurocargo: opciones A y B en la misma hoja, con todas las cargas del camión",()=>{
 const h=hojaPlanoPalets({matricula:"0000-xxx",repartidores:["ANA","ANA"],cargas:["LP26-1","LP26-2"]},conMatricula);
 assert.equal(h.match(/class="pale"/g).length,17);
 for(const t of ["Opción A","Opción B","8 americanos","6 americanos","3 europeos",">P8<",">E3<","<b>8 o 9<","<b>LP26-1, LP26-2<","<b>ANA<"])assert.ok(h.includes(t),t);
 assert.match(hojaPlanoPalets({matricula:"0001XXX",repartidores:["<b>"]},conMatricula),/&#60;b&#62;/);
});
test("los tres camiones de Jose llevan su imagen y el archivo existe",()=>{
 for(const m of ["4463 MGT","4528MGC","0357MLS"]){
  const src=hojaPlanoPalets({matricula:m}).match(/<img src="\.\/([^"]+)"/)[1];
  assert.ok(readFileSync(new URL("../"+src,import.meta.url)).length);
 }
});
test("cada palé cabe en su camión, ninguno se pisa y ninguna matrícula se repite",()=>{
 for(const plano of PLANOS)for(const o of plano.opciones){const {largo,ancho,pales}=colocar(o,plano.caja);pales.forEach((p,i)=>{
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
