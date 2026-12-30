import test from "node:test";
import assert from "node:assert/strict";
import {crearNombres,mensajeError} from "../src/nombres-articulo.mjs";
import {articuloCoincide} from "../src/control-cargas-checklist-ui.mjs";
const kas={sku:"PRD0004185",description:"KAS LIMON VIDRIO RET 20CL CAJA 24U",location:"A00-P01"};
function servidor(filas){
 const llamadas=[];
 return {filas,llamadas,
  from:()=>{const q={select:()=>q,eq:()=>q,order:()=>q,range:async(a,b)=>({data:filas.slice(a,b+1),error:null})};return q;},
  rpc:async(n,p)=>{llamadas.push([n,p]);return {data:p.p_nombre.trim()||null,error:null};}};
}
const memoria=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
test("Sin nombre propio sale el del ERP; con nombre propio sale el escrito",async()=>{
 const c=servidor([]),n=crearNombres({client:c,storage:memoria(),editable:true});
 assert.equal(n.de(kas),kas.description);
 await n.guardar(kas,"KAS LIMON RETORNABLE 20CL");
 assert.equal(n.de(kas),"KAS LIMON RETORNABLE 20CL");
 assert.equal(kas.description,"KAS LIMON VIDRIO RET 20CL CAJA 24U");
 assert.equal(n.de({...kas,description:"KAS LIMON **?** VIDRIO RET 20CL"}),"KAS LIMON RETORNABLE 20CL **?**");
 await n.guardar(kas,"");
 assert.equal(n.de(kas),kas.description);
});
test("Otro aparato recibe los nombres, también más de 1.000, y los recuerda sin conexión",async()=>{
 const filas=Array.from({length:1500},(_,i)=>({sku:"PRD"+i,nombre:"N"+i})),s=memoria();
 const n=crearNombres({client:servidor(filas),storage:s});
 assert.equal(await n.descargar(),true);assert.equal(await n.descargar(),false);
 assert.equal(n.de({sku:"PRD1499",description:"X"}),"N1499");
 assert.equal(crearNombres({client:null,storage:s}).de({sku:"PRD3",description:"X"}),"N3");
});
test("Errores en lenguaje sencillo",()=>{
 assert.match(mensajeError({message:"NOMBRE_REPETIDO PRD0000001"}),/PRD0000001/);
 assert.match(mensajeError({code:"42501"}),/no puede/);
});
test("El buscador encuentra por nombre escrito, nombre del ERP y código",()=>{
 for(const t of ["retornable","vidrio ret","prd0004185","a00"])assert.ok(articuloCoincide(kas,t,"KAS LIMON RETORNABLE 20CL"),t);
 assert.ok(!articuloCoincide(kas,"naranja","KAS LIMON RETORNABLE 20CL"));
});
