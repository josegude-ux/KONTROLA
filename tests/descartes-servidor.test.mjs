import test from "node:test";
import assert from "node:assert/strict";
import {crearAdaptadorLocalDescarte,resolverConServidor} from "../src/control-cargas-descarte-adapter.mjs";
import {crearSincronizacionPanel} from "../src/prueba3-panel-sync.mjs";

const H1="a".repeat(64),LP="LP26-23996";
const scope="_visura_"+"a".repeat(24);
const storage=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};};
const decidir=(cargaLocal=null,s=storage())=>crearAdaptadorLocalDescarte({scope,storage:s}).decidirImportacion({lp:LP,hash:H1,cargaLocal});
const existente={id:LP,pdfHash:H1};

test("Aparato sin registro: si el servidor dice que no está descartada, se importa sin preguntar ni avisar",()=>{
 for(const local of [null,existente]){
  const d=resolverConServidor(decidir(local),"libre");
  assert.equal(d.accion,"importar");assert.equal(d.aviso,null);
 }
});
test("Descartada en el servidor: se pide confirmación, sea nueva o ya existente",()=>{
 for(const local of [null,existente])assert.equal(resolverConServidor(decidir(local),"descartada").accion,"confirmar_descartada");
});
test("Sin poder consultar el servidor: se importa y queda anotado, sin preguntar",()=>{
 for(const local of [null,existente]){
  const d=resolverConServidor(decidir(local),"desconocido");
  assert.equal(d.accion,"importar");assert.match(d.aviso,/No se ha podido comprobar en el servidor/);
 }
});
test("El servidor no reactiva lo descartado en el aparato ni un registro local dañado",()=>{
 assert.equal(resolverConServidor(decidir({...existente,estado_descarte:"descartada"}),"libre").accion,"conservar");
 const s=storage();s.setItem("visura_prepara_descarte_v1"+scope,"{roto");
 assert.equal(resolverConServidor(decidir(existente,s),"libre").accion,"bloquear");
});

function panel(respuesta){
 const log=[];
 const client={from(t){const q={select(){return q},eq(k,v){log.push([t,k,v]);return q},in(k,v){log.push([t,k,v]);return respuesta();}};return q;}};
 return {log,sync:crearSincronizacionPanel({client,getLoads:()=>[],importar:async()=>"existe",esperaDescarteMs:20})};
}
test("Consulta de descarte: solo lee el estado de esa carga en el almacén",async()=>{
 const {log,sync}=panel(async()=>({data:[{lp:LP,estado:"descartada"}],error:null}));
 assert.equal(await sync.estadoDescarte(LP),"descartada");
 assert.deepEqual(log,[["visura_f3a_estados","almacen","COR_01_COR"],["visura_f3a_estados","lp",[LP]]]);
 sync.detener();
});
test("Consulta de descarte: activa o sin fila es libre",async()=>{
 for(const data of [[],[{lp:LP,estado:"activa"}]]){
  const {sync}=panel(async()=>({data,error:null}));
  assert.equal(await sync.estadoDescarte(LP),"libre");sync.detener();
 }
});
test("Consulta de descarte: error, caída o demora es desconocido",async()=>{
 for(const r of [async()=>({data:null,error:{code:"42501"}}),async()=>{throw Error("sin red")},()=>new Promise(()=>{})]){
  const {sync}=panel(r);
  assert.equal(await sync.estadoDescarte(LP),"desconocido");sync.detener();
 }
});
