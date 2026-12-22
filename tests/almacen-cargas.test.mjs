import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PREFIJO_CARGAS,crearAlmacenCargas,esAntigua,fechaCorte,liberarEspacio} from "../src/almacen-cargas.mjs";
import {crearSincronizacionPanel} from "../src/prueba3-panel-sync.mjs";
import {zonaVisible} from "../src/prueba3-tiempos.mjs";
const scope="_visura_"+"a".repeat(24),clave=PREFIJO_CARGAS+scope,ahora=()=>new Date("2026-12-22T19:00:00Z");
function memoria(limite=Infinity){
 const m=new Map(),usado=()=>[...m].reduce((n,[k,v])=>n+k.length+v.length,0);
 return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,removeItem:k=>{m.delete(k);},
  setItem(k,v){const antes=m.get(k);m.set(k,String(v));if(usado()>limite){if(antes===undefined)m.delete(k);else m.set(k,antes);throw Error("QuotaExceededError");}}};
}
function archivoFalso({roto=false}={}){
 const m=new Map(),si=()=>{if(roto)throw Error("sin IndexedDB");};
 return {m,leer:async()=>{si();return [...m.values()];},guardar:async fs=>{si();for(const f of fs)m.set(f.id,f);},borrar:async ids=>{for(const i of ids)m.delete(i);},vaciar:async()=>m.clear()};
}
const carga=(n,date,peso=2000)=>({id:"LP26-"+n,date,products:[{sku:"X",qty:1}],relleno:"y".repeat(peso)});
const enLS=s=>JSON.parse(s.getItem(clave)).map(r=>r.id);

test("Corte: 3 días; sin fecha reconocible nunca es antigua",()=>{
 const c=fechaCorte(ahora());assert.equal(c,"2026-12-19");
 assert.equal(esAntigua(carga(1,"18/12/2026"),c),true);assert.equal(esAntigua(carga(1,"19/12/2026"),c),false);
 assert.equal(esAntigua(carga(1,"23/12/2026"),c),false);assert.equal(esAntigua(carga(1,""),c),false);
});
test("Lo antiguo pasa al archivo y se recupera entero",async()=>{
 const storage=memoria(),archivo=archivoFalso(),loads=[carga(1,"04/11/2026"),carga(2,"23/12/2026")];
 const a=crearAlmacenCargas({scope,clave,storage,archivo,ahora});
 a.escribir(loads);assert.deepEqual(enLS(storage),["LP26-1","LP26-2"],"sin archivar todavía no sale de localStorage");
 await a.guardar(loads);assert.deepEqual(enLS(storage),["LP26-2"]);
 const otro=crearAlmacenCargas({scope,clave,storage,archivo,ahora});
 assert.deepEqual(await otro.recuperar([loads[1]]),[loads[0]]);
 // Un cambio posterior en una antigua no se pierde aunque aún no se haya archivado.
 const cambiada={...loads[0],destination:"FERROL"};otro.escribir([cambiada,loads[1]]);
 assert.deepEqual(enLS(storage),["LP26-1","LP26-2"]);
 await otro.podar([loads[1]]);assert.equal(archivo.m.size,0);
});
test("Almacenamiento lleno: entran las cargas nuevas y queda hueco para la sesión",async()=>{
 const storage=memoria(400000),archivo=archivoFalso();
 const viejas=Array.from({length:170},(_,i)=>carga(1000+i,"10/11/2026"));
 storage.setItem(clave,JSON.stringify(viejas));
 assert.throws(()=>storage.setItem(clave,JSON.stringify([...viejas,...Array.from({length:66},(_,i)=>carga(2000+i,"23/12/2026"))])));
 const loads=[...viejas,...Array.from({length:66},(_,i)=>carga(2000+i,"23/12/2026"))];
 await crearAlmacenCargas({scope,clave,storage,archivo,ahora}).guardar(loads);
 assert.equal(enLS(storage).length,66);assert.equal(archivo.m.size,170);
 storage.setItem("sesion","z".repeat(5000));
});
test("Sin IndexedDB no se quita nada de localStorage",async()=>{
 const storage=memoria(),archivo=archivoFalso({roto:true}),loads=[carga(1,"04/11/2026")];
 const a=crearAlmacenCargas({scope,clave,storage,archivo,ahora});
 await assert.rejects(a.guardar(loads));a.escribir(loads);assert.deepEqual(enLS(storage),["LP26-1"]);
 assert.equal(await liberarEspacio({storage,abrir:()=>archivo,ahora}),0);assert.deepEqual(enLS(storage),["LP26-1"]);
});
test("Al abrir la app se libera espacio antes de crear la sesión",async()=>{
 const storage=memoria(),archivo=archivoFalso();
 storage.setItem(clave,JSON.stringify([carga(1,"04/11/2026"),carga(2,"23/12/2026")]));storage.setItem("otra","1");
 assert.equal(await liberarEspacio({storage,abrir:s=>{assert.equal(s,scope);return archivo;},ahora}),1);
 assert.deepEqual(enLS(storage),["LP26-2"]);assert.equal(archivo.m.size,1);assert.equal(storage.getItem("otra"),"1");
 const app=readFileSync(new URL("../src/app.mjs",import.meta.url),"utf8");
 assert.ok(app.indexOf("liberarEspacio()")>0&&app.indexOf("liberarEspacio()")<app.indexOf("client=createClient("));
 assert.ok(readFileSync(new URL("../sw.js",import.meta.url),"utf8").includes('"./src/almacen-cargas.mjs"'));
});
test("Panel: tarjeta sin casilla a todo el ancho y «Sin imprimir» se apaga con Todas, Hoy e historial",()=>{
 const p=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
 assert.ok(p.includes(".loads-panel #loadList .load-entry{display:flex;"));assert.ok(!p.includes("grid-template-columns:35px"));
 assert.equal(p.split("filter='Todas';soloSinImprimir=false;list()").length-1,2);
 assert.ok(p.includes("if(filter==='Todas')soloSinImprimir=false;"));
});
test("Lista de operarios: se calcula la parte del marco que está a la vista",()=>{
 assert.deepEqual(zonaVisible({top:-3000},900,9000),{arriba:3000,alto:900});
 assert.deepEqual(zonaVisible({top:140},900,9000),{arriba:0,alto:760});
 assert.deepEqual(zonaVisible({top:-8500},900,9000),{arriba:8500,alto:500});
});
test("Las marcas de impresa se leen antes de bajar los PDF",async()=>{
 const orden=[],h="b".repeat(64),fila={codigo:"LP26-24044",fecha:"2026-12-23",documento_ruta:"documentos/LP26-24044/"+h+".pdf",documento_hash:h,archivado:false,almacen:"COR_01_COR"};
 const client={auth:{getUser:async()=>({data:{user:{id:"u"}}})},rpc:async()=>({data:[],error:null}),
  from(t){const q={select:()=>q,eq:()=>q,gte:()=>q,order:()=>q,limit:async()=>{orden.push(t);return {data:t==="kontrola_cargas"?[fila]:t==="visura_p3_impresiones"?[{codigo:"LP26-24044",veces:1,ultima_en:"2026-12-22T18:00:00Z"}]:[],error:null};}};return q;},
  storage:{from:()=>({download:async()=>{orden.push("pdf");return {data:new Blob(["x"]),error:null};}})}};
 let marcada=null,s;
 s=crearSincronizacionPanel({client,ahora,getLoads:()=>[],importar:async()=>{marcada=s.impresas().has("LP26-24044");return "importada";},normalizar:x=>x,impresiones:{storage:memoria(),clave:"i"}});
 await s.sincronizar();assert.equal(marcada,true);assert.ok(orden.indexOf("visura_p3_impresiones")<orden.indexOf("pdf"));
});
