import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {crearFotos,esDeLinea,faltanFotos,admiteFotos,textoErrorFoto} from "../src/fotos-carga.mjs";

const load={id:"LP26-71002",products:[{sku:"A",description:"ART A"},{sku:"B",description:"ART B"},{sku:"A",description:"ART A"}]};
function servidor(){
 const s={filas:[],llamadas:[],caido:false,retirados:[]};
 const q=()=>{const o={select:()=>o,eq:()=>o,is:()=>o,not:()=>o,gt:()=>o,in:()=>o,order:()=>o,or:()=>{o.limpieza=true;return o;},
  limit:async()=>s.caido?{error:{message:"Failed to fetch"}}:{data:o.limpieza?[{ruta:"vieja.jpg"}]:s.filas,error:null}};return o;};
 s.client={from:q,rpc:async(n,a)=>{s.llamadas.push(n);return s.caido?{error:{message:"Failed to fetch"}}:{data:n==="visura_p3_foto_reservar"?a.p_codigo+"/"+a.p_id+".jpg":null,error:s.fallo?{message:s.fallo}:null};},
  storage:{from:()=>({upload:async()=>({error:s.subida||null}),remove:async r=>{s.retirados.push(...r);return {error:null};}})}};
 return s;
}
const crear=(s,userId,avisar)=>crearFotos({client:s.client,userId,avisar,reducirFoto:async f=>new Blob([f])});

test("Foto de palés o de artículo: qué falta al cerrar",()=>{
 assert.ok(admiteFotos(load));assert.ok(!admiteFotos({id:"X"}));
 const fotos=[{linea:0,sku:"A"}];
 assert.ok(esDeLinea(fotos[0],load,0));
 assert.ok(!esDeLinea(fotos[0],load,2),"mismo código en otra línea: no se confunde");
 assert.ok(esDeLinea({linea:1,sku:"A"},load,0),"hoja resubida con otro orden: manda el código");
 assert.deepEqual(faltanFotos(fotos,load,[0,1]),{pales:true,articulos:[1]});
 assert.deepEqual(faltanFotos([{linea:null}],load,[]),{pales:false,articulos:[]});
});

test("Sin red la foto queda pendiente, se avisa y se sube al reintentar",async()=>{
 const s=servidor(),avisos=[];s.caido=true;
 const f=crear(s,"u1",t=>avisos.push(t));
 await f.anadir(load,1,"img");
 assert.equal(f.pendientes(load).length,1);assert.match(avisos[0],/no se ha guardado/);
 assert.equal(crear(s,"u1").pendientes(load).length,1,"no se pierde al salir y volver a la pantalla");
 assert.equal(crear(s,"u2").pendientes(load).length,0,"otro usuario no la ve");
 s.caido=false;f.reintentar();await new Promise(r=>setTimeout(r,5));
 assert.equal(f.pendientes(load).length,0);
 assert.equal(f.deLinea(load,1).length,1);
 assert.deepEqual(s.llamadas.slice(-2),["visura_p3_foto_reservar","visura_p3_foto_confirmar"]);
});

test("Un rechazo del servidor no se reintenta solo; una subida repetida se confirma",async()=>{
 const s=servidor(),f=crear(s,"u3");s.fallo="DEMASIADAS_FOTOS";
 await f.anadir(load,null,"img");const n=s.llamadas.length;f.reintentar();
 assert.equal(s.llamadas.length,n);assert.match(f.pendientes(load)[0].error,/máximo/);
 await f.borrar(f.pendientes(load)[0]);assert.equal(f.local(load).length,0);
 s.fallo=null;s.subida={message:"The resource already exists"};
 await f.anadir(load,null,"img");assert.equal(f.pendientes(load).length,0);
 assert.match(textoErrorFoto({message:"ESPACIO_FOTOS_LLENO"}),/lleno/);
});

test("Retira del servidor lo caducado y después limpia las fichas",async()=>{
 const s=servidor();await crear(s,"u4").limpiar(true);
 assert.deepEqual(s.retirados,["vieja.jpg"]);assert.equal(s.llamadas.at(-1),"visura_p3_fotos_limpiar");
});

test("Conectado en la app, precargado y sin usar la memoria local",()=>{
 const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
 assert.ok(read("sw.js").includes('"./src/fotos-carga.mjs"'));
 assert.match(read("src/app.mjs"),/crearFotos\(\{client,userId:accountId/);
 assert.match(read("src/control-cargas-checklist-ui.mjs"),/await fotos\.avisoCierre/);
 assert.doesNotMatch(read("src/fotos-carga.mjs"),/localStorage\.|setItem/);
});
