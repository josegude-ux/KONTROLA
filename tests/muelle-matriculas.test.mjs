import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {agruparMatriculas,observacionPrincipal,guardarCheck,leerMatriculas,matriculaValida} from "../src/muelle-matriculas.mjs";

const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const carga=(codigo,matricula,mas={})=>({codigo,fecha:"2026-12-31",matricula,destino:"CORUÑA",repartidor:"LEO",observaciones:"OBS "+codigo,...mas});
const cargas=[carga("LP26-2","0000AAA",{observaciones:"SEGUNDA CARGA, MÁS LARGA"}),carga("LP26-1","0000AAA"),carga("LP26-3",""),carga("LP26-4",""),carga("LP26-5","1111BBB",{destino:"FERROL"}),carga("LP26-6","0000AAA",{fecha:"2026-12-30"})];

test("un check por camión con una sola observación; ni Ferrol ni las cargas sin matrícula salen",()=>{
  const g=agruparMatriculas(cargas,{dia:"2026-12-31",hechas:new Set(["LP26-1"])});
  assert.deepEqual(g.map(x=>[x.matricula,x.hecha,x.cargas.map(c=>c.codigo),x.observaciones]),
    [["0000AAA",false,["LP26-1","LP26-2"],"SEGUNDA CARGA, MÁS LARGA"]]);
});
test("misma ruta numerada: la 1, venga en el orden que venga; si no, la más larga",()=>{
  for(const [lista,sale] of [[["MALLOS 1*","MALLOS 2* NO CARGAR"],"MALLOS 1*"],[["ENSANCHE 2","ENSANCHE 1"],"ENSANCHE 1"],
    [["VARIOS 2ª CARGA","VARIOS 1ª CARGA"],"VARIOS 1ª CARGA"],[["CASTROS 1","CASTROS 2","BELLINI* EUROPEOS"],"CASTROS 1"],
    [["ROCHESTER*","CENTRO 4*+FILOMATIC+ROCHESTER"],"CENTRO 4*+FILOMATIC+ROCHESTER"],[["","VARIOS127"],"VARIOS127"],[[""],""]])
    assert.equal(observacionPrincipal(lista),sale);
});
test("un camión hecho vuelve a faltar si le entra otra carga",()=>{
  const una=[cargas[1]],hechas=new Set(["LP26-1"]);
  assert.equal(agruparMatriculas(una,{dia:"2026-12-31",hechas})[0].hecha,true);
  assert.equal(agruparMatriculas([...una,cargas[0]],{dia:"2026-12-31",hechas})[0].hecha,false);
});
test("«Huecos» no es una matrícula",()=>{
  assert.equal(matriculaValida("Huecos"),"");assert.equal(matriculaValida(null),"");assert.equal(matriculaValida("0000 aaa"),"0000AAA");
});
function falso(tablas,llamadas=[]){
  return {llamadas,from(tabla){
    const q={};for(const m of ["select","eq","gte","limit","upsert","delete","in"])q[m]=(...a)=>{llamadas.push([tabla,m,...a]);return q;};
    q.then=(ok,ko)=>Promise.resolve(tablas[tabla]||{data:[],error:null}).then(ok,ko);return q;
  }};
}
test("lee los campos de la hoja impresa; el destino manual manda y un fallo no se calla",async()=>{
  const t={kontrola_cargas:{data:[{codigo:"LP26-1",fecha:"2026-12-31",matricula:"0000AAA",repartidor:"X",archivado:false},{codigo:"LP26-9",fecha:"2026-12-31",archivado:true}],error:null},
    visura_p3_cabeceras:{data:[{codigo:"LP26-1",repartidor:"Raúl Fernández Barbeito",observaciones:" NO  CARGAR ",destino:"CORUÑA"}],error:null},
    visura_p3_ajustes:{data:[{codigo:"LP26-1",destino:"FERROL"}],error:null},visura_muelle_checks:{data:[{codigo:"LP26-1"}],error:null}};
  const r=await leerMatriculas({client:falso(t),almacen:"COR_01_COR"});
  assert.deepEqual(r.cargas,[{codigo:"LP26-1",fecha:"2026-12-31",matricula:"0000AAA",destino:"FERROL",repartidor:"RAÚL",observaciones:"NO CARGAR"}]);
  assert.ok(r.hechas.has("LP26-1"));
  await assert.rejects(leerMatriculas({client:falso({...t,visura_muelle_checks:{data:null,error:Error("sin tabla")}}),almacen:"COR_01_COR"}),/sin tabla/);
});
test("marcar inserta y desmarcar borra solo esas cargas",async()=>{
  const c=falso({});
  await guardarCheck({client:c,codigos:["LP26-1","LP26-2"],hecha:true});await guardarCheck({client:c,codigos:["LP26-1"],hecha:false});
  assert.deepEqual(c.llamadas.map(l=>l.slice(1,3)),[["upsert",[{codigo:"LP26-1"},{codigo:"LP26-2"}]],["delete"],["in","codigo"]]);
});
test("el botón está oculto salvo para administración y el módulo funciona instalado",()=>{
  assert.match(read("index.html"),/id="openMatriculas"[^>]*hidden/);
  assert.ok(read("src/app.mjs").includes('visible($("openMatriculas"),ownProfile.rol==="administrador");'));
  assert.ok(read("sw.js").includes('"./src/muelle-matriculas.mjs"'));
});
