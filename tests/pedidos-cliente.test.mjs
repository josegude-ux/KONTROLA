import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {armarPedidos,coincide,ordenReparto,conIncidencias,sobraDe,faltasDe,repartoTerminado,crearPedidos,borrarCopias,COPIA} from "../src/pedidos-cliente.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const datos={codigo:"LP26-1",clientes:[{codigo:"CLI1",nombre:"BAR UNO"},{codigo:"CLI2",nombre:"BAR DOS"}],unidades:{P1:"CAJA"},
  lineas:[{c:0,s:"P1",d:"VINO",q:5,a:0},{c:0,s:"P2",d:"AGUA",q:2,a:1},{c:1,s:"P1",d:"VINO",q:0,a:3}],
  marcas:[{c:"CLI1",s:"P1",e:"ok",p:5,en:"2026-12-31T08:00:00Z"},{c:"CLI1",s:"P2",e:"ok",p:9,en:"2026-12-31T08:00:00Z"}]};
const memoria=()=>{const o={};Object.defineProperties(o,{getItem:{value:k=>o[k]??null},setItem:{value:(k,v)=>{o[k]=String(v);}},removeItem:{value:k=>{delete o[k];}}});return o;};

test("separa abonos, no arrastra marcas de otra cantidad y vale la marca más reciente",()=>{
  const [a,b]=armarPedidos(datos);
  assert.deepEqual(a.articulos.map(x=>[x.sku,x.unit,x.estado]),[["P1","CAJA","ok"],["P2","","pendiente"]]);
  assert.equal(a.completo,false);assert.equal(a.abonos.length,1);
  assert.equal(b.articulos.length,0);assert.equal(b.completo,false);
  const op=(en,m)=>[{codigo:"LP26-1",cliente:"CLI1",en,marcas:[m]}];
  assert.equal(armarPedidos(datos,op("2026-12-31T07:00:00Z",{s:"P1",p:5,e:"pendiente"}))[0].hechos,1);
  const c=armarPedidos(datos,op("2026-12-31T09:00:00Z",{s:"P2",p:2,e:"incidencia",n:1,t:"falta"}))[0];
  assert.ok(c.completo);assert.equal(c.incidencias,1);assert.equal(c.articulos[1].cantidad,1);
});
test("sin red la marca queda en el aparato, sobrevive al cierre y se envía después",async()=>{
  const storage=memoria();let red=false;const llegadas=[];
  const client={rpc:async(n,p)=>{if(!red)return {error:{message:"TypeError: Load failed"}};llegadas.push([n,p.p_cliente,p.p_en]);return {data:n==="visura_pedidos_carga"?datos:1,error:null};}};
  const x={client,storage,usuario:"u"},a=crearPedidos(x);
  a.marcar("LP26-1","CLI1",[{s:"P1",p:5,e:"ok"}],"2026-12-31T09:00:00Z");
  assert.ok((await a.enviar()).error);assert.equal(a.pendientes(),1);
  const b=crearPedidos(x);assert.equal(b.colaDe("LP26-1").length,1);
  await assert.rejects(b.carga("LP26-1"));
  red=true;assert.equal((await b.enviar()).error,null);assert.equal(crearPedidos(x).pendientes(),0);
  assert.deepEqual(llegadas[0],["visura_pedidos_marcar","CLI1","2026-12-31T09:00:00Z"]);
  await b.carga("LP26-1");red=false;assert.equal((await b.carga("LP26-1")).sinRed,true);
  red=true;b.marcar("LP26-1","CLI1",[{s:"P2",p:2,e:"ok"}],"2026-12-31T10:00:00Z");await b.enviar();red=false;
  assert.equal(armarPedidos((await b.carga("LP26-1")).datos)[0].hechos,2,"lo ya enviado sigue marcado sin cobertura");
  assert.ok(Object.keys(storage).some(k=>k.startsWith(COPIA)));borrarCopias(storage);assert.ok(!Object.keys(storage).some(k=>k.startsWith(COPIA)));
});
test("solo se descarta lo que el servidor rechaza; con la sesión caducada se conserva, y sin sitio se avisa",async()=>{
  let error={code:"PGRST301",message:"JWT expired"};
  const p=crearPedidos({client:{rpc:async()=>({error})},storage:{getItem:()=>null,setItem(){throw Error("QuotaExceeded");},removeItem(){}},usuario:"u"});
  p.marcar("LP26-1","CLI1",[{s:"P1",p:5,e:"ok"}]);assert.equal(p.guardada(),false);
  await p.enviar();assert.equal(p.pendientes(),1);
  error={code:"22023",message:"MARCAS_INVALIDAS"};
  assert.equal((await p.enviar()).perdidas,1);assert.equal(p.pendientes(),0);
});
test("solo administración, borra datos al salir y funciona instalado",()=>{
  assert.match(read("index.html"),/id="openPedidos"[^>]*hidden/);
  const app=read("src/app.mjs");
  assert.ok(app.includes('visible($("openPedidos"),ownProfile.rol==="administrador");'));
  assert.ok(app.includes("if(!conservar){borrarCopias(localStorage);"));
  assert.ok(read("sw.js").includes('"./src/pedidos-cliente.mjs"'));
});
test("el buscador no distingue acentos ni orden, mira la dirección y no ocupa la copia del aparato",async()=>{
  const c={nombre:"CAFÉ-BAR O'PEÑASCO",direccion:"RÚA REAL 12, 15003 A CORUÑA"};
  for(const t of ["cafe","penasco cafe","real 12","BAR coruña",""])assert.ok(coincide(c,t),t);
  assert.ok(!coincide(c,"cafe lugo"));
  const storage=memoria(),p=crearPedidos({client:{rpc:async()=>({data:datos,error:null})},storage,usuario:"u"});
  await p.carga("LP26-1",{guardar:false});assert.deepEqual(Object.keys(storage),[]);
});
test("orden de reparto: el guardado manda; si no hay, el de otros días, y los nuevos al final",()=>{
  const d=x=>({codigo:"LP26-1",clientes:["A","B","C","D","E"].map(codigo=>({codigo})),...x});
  assert.deepEqual(ordenReparto(d({})),{guardado:false,puestos:[],codigos:["A","B","C","D","E"]});
  const o=ordenReparto(d({previos:[["C","X","A"],["D","A","B"]]}));
  assert.deepEqual(o.codigos,["C","D","A","B","E"]);assert.equal(o.guardado,false);assert.equal(o.puestos.length,4);
  const g=d({orden:["E","Z","B"],ordenEn:"2026-12-31T08:00:00Z",previos:[["A","B"]]});
  assert.deepEqual(ordenReparto(g).codigos,["E","B","A","C","D"]);
  assert.equal(ordenReparto(g,[{codigo:"LP26-1",orden:["D"],en:"2026-12-31T09:00:00Z"}]).codigos[0],"D");
  assert.equal(ordenReparto(g,[{codigo:"LP26-1",orden:["D"],en:"2026-12-31T07:00:00Z"}]).codigos[0],"E");
});
test("el orden se guarda sin red, se envía después y sin el servidor nuevo no se ofrece",async()=>{
  const storage=memoria(),llegadas=[];let red=true,nuevo=true;
  const client={rpc:async(n,p)=>{if(!red)return {error:{message:"Load failed"}};llegadas.push([n,p]);
    if(n==="visura_pedidos_orden_leer")return nuevo?{data:{orden:null,en:null,previos:[["CLI2","CLI1"]]},error:null}:{data:null,error:{code:"PGRST202"}};
    return {data:n==="visura_pedidos_carga"?structuredClone(datos):true,error:null};}};
  const p=crearPedidos({client,storage,usuario:"u"});
  assert.equal((await p.carga("LP26-1")).datos.previos.length,1);
  red=false;p.ordenar("LP26-1",["CLI1","CLI2"]);p.ordenar("LP26-1",["CLI2","CLI1"]);
  assert.ok((await p.enviar()).error);assert.equal(armarPedidos(datos,p.colaDe("LP26-1")).length,2);
  assert.deepEqual(ordenReparto((await p.carga("LP26-1")).datos).puestos,["CLI2","CLI1"]);
  red=true;await p.enviar();assert.equal(p.pendientes(),0);
  assert.deepEqual(llegadas.at(-1)[1].p_clientes,["CLI2","CLI1"]);
  nuevo=false;assert.ok(!(await crearPedidos({client,storage:memoria(),usuario:"u"}).carga("LP26-1")).datos.conOrden);
});
test("sin cobertura se ve la lista del día ya consultado, y al salir se borra",async()=>{
  const storage=memoria();let red=true;
  const p=crearPedidos({client:{rpc:async()=>red?{data:[{codigo:"LP26-1"}],error:null}:{error:{message:"Failed to fetch"}}},storage,usuario:"u"});
  await p.dia("A","2026-12-31");red=false;
  assert.deepEqual(await p.dia("A","2026-12-31"),{cargas:[{codigo:"LP26-1"}],sinRed:true});
  await assert.rejects(p.dia("A","2027-01-04"));
  borrarCopias(storage);assert.deepEqual(Object.keys(storage),[]);
});
test("el repartidor no puede abrir otra pantalla ni subir PDF",()=>{
  const app=read("src/app.mjs");
  assert.ok(app.includes('if(esRepartidor()&&id!=="settingsView")id="pedidosView";'));
  assert.ok(app.includes("subir:esRepartidor()?null:"));
});
test("el resumen solo lleva los artículos con incidencia vigente, también lo pendiente de enviar",()=>{
  const op={codigo:"LP26-1",cliente:"CLI1",en:"2026-12-31T09:00:00Z",marcas:[{s:"P2",p:2,e:"incidencia",n:1,t:"falta",o:"rota"}]};
  const [c,...resto]=conIncidencias(armarPedidos(datos,[op]));
  assert.equal(resto.length,0);assert.deepEqual(c.malos.map(a=>[a.sku,a.qty,a.cantidad,a.tipo,a.nota]),[["P2",2,1,"falta","rota"]]);
  assert.deepEqual(conIncidencias(armarPedidos(datos)),[]);
});
test("al terminar, lo que sobra se cruza con lo que faltó; lo roto no cuenta como falta",()=>{
  const d={codigo:"LP26-1",clientes:[{codigo:"A",nombre:"BAR A"},{codigo:"B",nombre:"BAR B"},{codigo:"C",nombre:"SOLO ABONO"}],
    lineas:[{c:0,s:"P1",d:"VINO",q:5,a:0},{c:1,s:"P1",d:"VINO",q:2,a:0},{c:1,s:"P2",d:"AGUA",q:3,a:0},{c:2,s:"P2",d:"AGUA",q:0,a:1}]};
  const m=(cliente,s,p,n,t)=>({codigo:"LP26-1",cliente,en:"2026-12-31T09:00:00Z",marcas:[{s,p,e:"incidencia",n,t}]});
  const cola=[m("A","P1",5,3.5,"falta"),m("B","P1",2,1,"falta")];
  assert.equal(repartoTerminado(armarPedidos(d,cola)),false);
  cola.push(m("B","P2",3,2,"roto"));
  const pedidos=armarPedidos(d,cola);assert.equal(repartoTerminado(pedidos),true);assert.equal(repartoTerminado([]),false);
  assert.deepEqual(faltasDe(pedidos).map(f=>[f.sku,f.total,f.clientes]),[["P1",2.5,[{nombre:"BAR A",n:1.5},{nombre:"BAR B",n:1}]]]);
});
test("lo que sobra se guarda sin red, vale lo más reciente y «no sobra nada» no es lo mismo que no haberlo dicho",async()=>{
  const storage=memoria(),guardado={};let red=true,nuevo=true;
  const client={rpc:async(n,p)=>{if(!red)return {error:{message:"Load failed"}};
    if(n==="visura_pedidos_sobrantes_guardar"){guardado[p.p_codigo]={lista:p.p_lista,en:p.p_en};return {data:true,error:null};}
    if(n==="visura_pedidos_sobrantes_leer")return nuevo?{data:guardado,error:null}:{data:null,error:{code:"PGRST202"}};
    if(n==="visura_pedidos_dia")return {data:[{codigo:"LP26-1",pdf:true}],error:null};
    return {data:n==="visura_pedidos_carga"?structuredClone(datos):true,error:null};}};
  const p=crearPedidos({client,storage,usuario:"u"});
  const a=(await p.carga("LP26-1")).datos;assert.equal(a.conSobra,true);assert.equal(sobraDe(a),null);
  red=false;p.sobrar("LP26-1",[{s:"P1",d:"VINO",q:1}],"2026-12-31T09:00:00Z");p.sobrar("LP26-1",[],"2026-12-31T10:00:00Z");
  assert.ok((await p.enviar()).error);assert.deepEqual(sobraDe(a,p.colaDe("LP26-1")).lista,[]);
  assert.deepEqual(sobraDe((await p.carga("LP26-1")).datos).lista,[]);
  red=true;await p.enviar();assert.equal(p.pendientes(),0);assert.deepEqual(guardado["LP26-1"].lista,[]);
  assert.deepEqual((await p.dia("A","2026-12-31")).cargas[0].sobra,[]);
  nuevo=false;assert.ok(!(await p.dia("A","2026-12-31")).cargas[0].conSobra);
});
test("el repartidor solo puede poner falta o roto; la verificación conserva todos los tipos",()=>{
  assert.ok(read("src/pedidos-cliente.mjs").includes('tipos:["falta","roto"]'));
  assert.ok(!read("src/control-cargas-checklist-ui.mjs").includes("tipos:["));
});
