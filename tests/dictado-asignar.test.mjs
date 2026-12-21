import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {interpretar,comprobar,buscarCargas,vista} from "../src/dictado-asignar.mjs";
const operarios=["RIVADAS","BUDIÑO","JAVIER SANCHEZ","DIEGO PARDO","RODOLFO","FRAN","GUDE","EIROA"].map(nombre=>({id:nombre,nombre}));
const carga=(n,extra={})=>({codigo:"LP26-"+n,estado:"Sin iniciar",operario_id:null,operario_nombre:"",...extra});
const cargas=[23859,23860,23905,23842].map(n=>carga(n));
let k=0;const leer=(t,c=cargas)=>interpretar(t,{operarios,cargas:c,nuevoId:()=>"f"+(++k)});
const pares=(t,c)=>leer(t,c).map(f=>[f.operario,f.carga.slice(-3)]);

test("Nombre y carga en cualquier orden, con o sin comas",()=>{
 const esperado=[["RIVADAS","859"],["BUDIÑO","860"]];
 for(const t of ["Rivadas la 859, Budiño la 860","Rivadas la 859 Budiño la 860","la 859 para Rivadas y la 860 para Budiño","859 Rivadas 860 Budiño",
  "Rivadas, 859. Budiño, 860.","Asigna a Rivadas la carga LP26-23859 y a Budiño la 23.860","Ponle a Rivadas la 23 859\nBudiño 23,860",
  "Rivadas ochocientos cincuenta y nueve, Budiño ochocientos sesenta","Rivadas veintitrés mil ochocientos cincuenta y nueve Budiño veintitrés ochocientos sesenta","Rivadas 8 5 9, Budiño ocho seis cero"])
  assert.deepEqual(pares(t),esperado,t);
});
test("Números hablados con ceros y nombres sueltos",()=>{
 assert.deepEqual(pares("Pardo la novecientos cinco, Javi 842, Sánchez 860"),[["DIEGO PARDO","905"],["JAVIER SANCHEZ","842"],["JAVIER SANCHEZ","860"]]);
 assert.deepEqual(pares("Diego Pardo nueve cero cinco"),[["DIEGO PARDO","905"]]);
});
test("Nombres mal escritos por el dictado: igual sonido vale, parecido se pregunta, desconocido nunca se adjudica",()=>{
 const [a]=leer("Ribadas 859");assert.equal(a.operario,"RIVADAS");assert.equal(a.nombreSeguro,true);
 const [b]=leer("Rodolfa 859");assert.equal(b.operario,"RODOLFO");assert.equal(b.nombreSeguro,false);
 const c=leer("Jude 859, Budiño 860");assert.deepEqual(c.map(f=>f.operario),["","BUDIÑO"]);
 const d=leer("Rivadas 859 Yud 860");assert.deepEqual(d.map(f=>f.operario),["RIVADAS",""]);
 assert.equal(leer("Rivadas Budiño 859")[0].operario,"");
});
test("Si falta el nombre o la carga, sale en la lista para completarla",()=>{
 assert.deepEqual(pares("Rivadas, Budiño 860"),[["RIVADAS",""],["BUDIÑO","860"]]);
 assert.deepEqual(pares("859"),[["","859"]]);
 assert.deepEqual(leer("buenas noches"),[]);
});
test("Carga ambigua, inexistente o con pocas cifras",()=>{
 const dos=[carga(23859),carga(24859)];
 assert.equal(leer("Rivadas 859",dos)[0].carga,"");assert.equal(leer("Rivadas 859",dos)[0].opcionesCarga.length,2);
 assert.equal(leer("Rivadas 23859",dos)[0].carga,"LP26-23859");
 assert.deepEqual(buscarCargas("59",cargas),[]);
 assert.match(comprobar(leer("Rivadas 777"),{operarios,cargas}).filas[0].errores[0],/No encuentro la carga 777/);
});
test("Reglas: un operario una carga, cargas terminadas y repetidas",()=>{
 let r=comprobar(leer("Rivadas 859, Rivadas 860"),{operarios,cargas});assert.equal(r.pendientes,2);
 r=comprobar(leer("Rivadas 859, Budiño 859"),{operarios,cargas});assert.equal(r.todoListo,false);
 const fin=[carga(23859,{estado:"Finalizada"})];
 r=comprobar(leer("Rivadas 859",fin),{operarios,cargas:fin});assert.match(r.filas[0].errores[0],/terminada/);
});
test("Avisa de lo que se cierra y obliga a confirmar un cambio de operario",()=>{
 const c=[carga(23859),carga(23860,{estado:"En preparación",operario_id:"FRAN",operario_nombre:"FRAN"}),carga(23842,{estado:"En preparación",operario_id:"RIVADAS",operario_nombre:"RIVADAS"})];
 const activas=c.filter(x=>x.estado==="En preparación");
 let r=comprobar(leer("Rivadas 859",c),{operarios,cargas:c,activas});
 assert.equal(r.todoListo,true);assert.deepEqual(r.filas[0].cierra,["LP26-23842"]);assert.match(r.filas[0].avisos[0],/se dará por terminada/);
 const f=leer("Budiño 860",c);r=comprobar(f,{operarios,cargas:c,activas});assert.equal(r.todoListo,false);
 f[0].confirmada="BUDIÑO|LP26-23860";assert.equal(comprobar(f,{operarios,cargas:c,activas}).todoListo,true);
 f[0].carga="LP26-23859";assert.notEqual(f[0].confirmada,f[0].operario+"|"+f[0].carga);
 r=comprobar(leer("Fran 860",c),{operarios,cargas:c,activas});assert.equal(r.filas[0].hecha,true);assert.equal(r.orden.length,0);
});
test("Orden: primero se libera la carga de quien también cambia; el intercambio se rechaza",()=>{
 const c=[carga(23859),carga(23860,{estado:"En preparación",operario_id:"FRAN",operario_nombre:"FRAN"}),carga(23842,{estado:"En preparación",operario_id:"RIVADAS",operario_nombre:"RIVADAS"})];
 const activas=c.filter(x=>x.estado==="En preparación");
 const f=leer("Fran 859, Budiño 860",c);for(const x of f)x.confirmada=x.operario+"|"+x.carga;
 assert.deepEqual(comprobar(f,{operarios,cargas:c,activas}).orden.map(x=>x.fila.operario),["BUDIÑO","FRAN"]);
 const g=leer("Fran 842, Rivadas 860",c);for(const x of g)x.confirmada=x.operario+"|"+x.carga;
 const r=comprobar(g,{operarios,cargas:c,activas});assert.equal(r.todoListo,false);assert.match(r.filas[0].errores[0],/intercambio/);
});
test("Si el servidor cambia mientras se revisa, lo visto ya no coincide",()=>{
 const f=leer("Rivadas 859"),antes=vista(comprobar(f,{operarios,cargas}));
 const c=[carga(23859,{estado:"En preparación",operario_id:"FRAN",operario_nombre:"FRAN"})];
 assert.notEqual(vista(comprobar(f,{operarios,cargas:c,activas:c})),antes);
});
test("Panel: botón solo para supervisor y módulos disponibles sin conexión",()=>{
 const html=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8"),sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
 assert.match(html,/<button class="solo-resp btn light" id="openVoz"/);
 for(const m of ["dictado-asignar","dictado-asignar-ui"])assert.ok(sw.includes('"./src/'+m+'.mjs"'));
});
