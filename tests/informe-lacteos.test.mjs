import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as pdfLib from "pdf-lib";
import {extraerHojas,elegirHojas,soloPreparacion,conVisitas,clasificarHoja,esLactea,familiaDe,resumenDia,hojaDia,resumenEvolucion,hojaEvolucion,rangoEvolucion,cuerpoHtml,pdfInforme} from "../src/informe-lacteos.mjs";
import {guardarHojas,textoGuardado,mountInformeLacteos} from "../src/informe-lacteos-ui.mjs";

// Disposición real de la «Hoja de carga agrupado por cliente», con datos ficticios.
const cols=y=>[{text:"Descripción",x:156,y},{text:"Nº lote",x:407,y},{text:"Total",x:591,y:y-10},{text:"Prevista",x:619,y:y-1},{text:"Cód. ud.1",x:745,y}];
const linea=(y,loc,sku,desc,q,ud)=>[{text:(loc?loc+" ":"")+sku,x:loc?36:68,y},...(Array.isArray(desc)?desc.map((d,i)=>({text:d,x:156,y:y-5+i*9})):[{text:desc,x:156,y}]),{text:q,x:607,y},{text:ud,x:725,y}];
const total=(y,v)=>[{text:"TOTAL:",x:466,y},{text:v,x:605,y},{text:"0",x:660,y}];
const cliente=(n,nombre,cli,filas,{carga="LP26-90001",imp="15/12/2026 17:56",rep="FC126"}={})=>({number:n,items:[
  {text:"Repartidor: "+rep+" NOMBRE FICTICIO",x:522,y:70},{text:nombre,x:522,y:82},{text:cli,x:522,y:106},{text:"Peso carga: 1.475,99",x:289,y:93},
  {text:"Cab carga: Preventa, "+carga,x:23,y:130},{text:"Fecha carga: 16/12/26",x:289,y:130},{text:imp,x:753,y:32},...cols(179),...filas]});
const A=o=>cliente(1,"CLIENTE A","CLI001",[...linea(210,"","PRD0014703","DEV. YOGUR FICTICIO 1U","-12","UD"),...linea(227,"ZFRIO","PRD0014859","YOGUR FICTICIO PACK 10U","6","PACK"),
  ...linea(244,"L05-P01","PRD0017617",["LECHE FICTICIA BRIK 1L CAJA","6U"],"1.010","CAJA"),...total(300,"1.004")],o);
const B=(o,q="2,5")=>cliente(2,"CLIENTE B","CLI002",[...linea(210,"ZFRIO","PRD0008131","QUESO FICTICIO /KG",q,"KG"),...linea(227,"ZFRIO","PRD0014859","YOGUR FICTICIO PACK 10U","4","PACK"),...total(300,"6,5")],o);

test("lee la hoja completa y cuadra con el total impreso",()=>{
  const [h,...mas]=extraerHojas([A(),B()]);
  assert.equal(mas.length,0);assert.deepEqual(h.problemas,[]);
  assert.deepEqual([h.codigo,h.fecha,h.impresa,h.pesoKg,h.ruta,h.clientes.length],["LP26-90001","2026-12-16","2026-12-15T17:56",1475.99,"FC 126",2]);
  assert.deepEqual(h.lineas.map(l=>[l.c,l.s,l.q,l.u,l.l,l.f]),[[0,"PRD0014703",-12,"UD","","yogur"],[0,"PRD0014859",6,"PACK","ZFRIO","yogur"],[0,"PRD0017617",1010,"CAJA","L05-P01","leche"],[1,"PRD0008131",2.5,"KG","ZFRIO","queso"],[1,"PRD0014859",4,"PACK","ZFRIO","yogur"]]);
  assert.equal(h.lineas[2].d,"LECHE FICTICIA BRIK 1L CAJA 6U");
});

test("continuación en otra página y descuadre detectado",()=>{
  const p1=cliente(1,"CLIENTE A","CLI001",linea(210,"ZFRIO","PRD0014859","YOGUR FICTICIO","6","PACK"));
  const p2={number:2,items:[{text:"15/12/2026 17:56",x:753,y:32},...cols(93),...linea(124,"ZFRIO","PRD0014860","YOGUR OTRO","3","PACK"),...total(200,"9")]};
  assert.deepEqual(extraerHojas([p1,p2])[0].problemas,[]);assert.equal(extraerHojas([p1,p2])[0].lineas.length,2);
  assert.match(extraerHojas([p1])[0].problemas[0],/falta el total/);
  assert.match(extraerHojas([A(),B({},"3,5")])[0].problemas[0],/las líneas suman 7.5 y la hoja dice 6.5/);
});

test("repetidas: cuenta una vez y vale siempre la impresa más tarde",()=>{
  const tarde={imp:"15/12/2026 19:10"};
  // Mismo PDF dos veces, y una versión posterior con un cliente menos, en cualquier orden.
  for(const orden of [[A(),B(),A(),B(),A(tarde)],[A(tarde),A(),B()]]){
    const r=elegirHojas(extraerHojas(orden));
    assert.equal(r.length,1);assert.equal(r[0].impresa,"2026-12-15T19:10");assert.equal(r[0].clientes.length,1);assert.equal(r[0].lineas.length,3);
  }
  // La misma impresión repartida en dos archivos se junta; el cambio de minuto no la parte en dos.
  const r=elegirHojas([...extraerHojas([A()]),...extraerHojas([B()]),...extraerHojas([B()])]);
  assert.equal(r[0].clientes.length,2);assert.equal(r[0].lineas.length,5);
  assert.equal(extraerHojas([A(),B({imp:"15/12/2026 17:57"})]).length,1);
});

test("familias y hojas sin lácteos",()=>{
  assert.deepEqual(["YOGUR CON NATA","MANTEQUILLA X","NATA MONTAR","QUESO DE LECHE","LECHE ENTERA","BATIDO CACAO"].map(familiaDe),["yogur","mantequilla","nata","queso","leche","otros"]);
  assert.equal(esLactea({lineas:[{f:"otros"}]}),false);assert.equal(esLactea({lineas:[{f:"otros"},{f:"leche"}]}),true);
});

test("resumen del día: suma cargas, sin devoluciones ni clientes que solo devuelven",async()=>{
  const otra=extraerHojas([A({carga:"LP26-90002"})])[0],filas=[extraerHojas([A(),B()])[0],otra].map(h=>({...h,peso_kg:h.pesoKg}));
  const r=resumenDia(filas,"2026-12-16"),yog=r.familias[0];
  assert.equal(yog.articulos.length,1);assert.equal(yog.articulos[0].cantidad,16);assert.equal(yog.articulos[0].clientes,2);
  assert.doesNotMatch(JSON.stringify(hojaDia(r)),/DEV\.|evoluci/);assert.equal(r.clientes,2);assert.equal(r.cargas.length,2);
  const html=cuerpoHtml(hojaDia(r));assert.match(html,/Resumen del día 16\/12\/2026/);assert.match(html,/2\.020 CAJA/);
  assert.doesNotMatch(cuerpoHtml(hojaDia(resumenDia([{codigo:"X",clientes:[],lineas:[{c:0,s:"P",d:"<b>x",q:1,u:"UD",f:"otros"}]}],"2026-12-16"))),/<b>x/);
  const doc=await pdfLib.PDFDocument.load(await pdfInforme(hojaDia(r),{pdfLib}));assert.equal(doc.getPageCount(),1);
  assert.match(cuerpoHtml(hojaDia(resumenDia([],"2026-12-20"))),/No hay hojas guardadas/);
});

test("evolución: periodos, totales y PDF de varias páginas",async()=>{
  assert.deepEqual(rangoEvolucion("dia","2028-02-10"),{desde:"2028-02-01",hasta:"2028-02-29",titulo:"febrero de 2028"});
  assert.equal(rangoEvolucion("mes","2026-12-10").hasta,"2026-12-31");
  const f=(periodo,yogur)=>({periodo,cargas:1,entregas:3,lineas:9,yogur,leche:"2",otros:1,kg:"2.5",peso:10,devueltas:4});
  const e=resumenEvolucion([f("2026-12-01",5),f("2026-11-01",7)],"mes","2026-12-10");
  assert.deepEqual(e.filas.map(x=>[x.etiqueta,x.bultos]),[["Noviembre",10],["Diciembre",8]]);assert.equal(e.total.bultos,18);assert.equal(e.total.kg,5);
  const largo=resumenEvolucion(Array.from({length:31},(_,i)=>f("2026-12-"+String(i+1).padStart(2,"0"),i)),"dia","2026-12-10");
  assert.ok((await pdfLib.PDFDocument.load(await pdfInforme(hojaEvolucion(largo),{pdfLib}))).getPageCount()>=2);
});

test("guarda por tandas y resume lo que pasó",async()=>{
  const envios=[],client={rpc:async(n,a)=>{envios.push([n,a.p_hojas.length]);return {data:a.p_hojas.map(h=>({out_codigo:h.codigo,out_resultado:"nueva"})),error:null};}};
  const c=await guardarHojas(client,Array.from({length:45},(_,i)=>({codigo:"LP26-"+(90000+i)})));
  assert.deepEqual(envios.map(e=>e[1]),[20,20,5]);assert.equal(c.nueva,45);assert.match(textoGuardado(c),/45 cargas nuevas guardadas/);
  await assert.rejects(()=>guardarHojas({rpc:async()=>({error:Error("sin red")})},[{}]),/sin red/);
});

test("pantalla conectada y precargada",()=>{
  const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8"),html=read("index.html"),ui=read("src/informe-lacteos-ui.mjs");
  for(const [,id] of ui.matchAll(/\$\("(\w+)"\)/g))assert.ok(html.includes('id="'+id+'"'),id);
  for(const f of ["informe-lacteos","informe-lacteos-ui"])assert.ok(read("sw.js").includes("./src/"+f+".mjs"));
  assert.match(read("src/app.mjs"),/alLeer:informeLacteos\.leer,alTerminar:informeLacteos\.guardar/);
});

test("las devoluciones no se guardan: ni líneas, ni clientes que solo devuelven, ni cargas de solo devoluciones",()=>{
  const dev=cliente(1,"SOLO DEVUELVE","CLI009",[...linea(210,"","PRD0014703","DEV. YOGUR FICTICIO 1U","-3","UD"),...total(300,"-3")]);
  const [h]=extraerHojas([dev,B()]);assert.deepEqual(h.problemas,[]);assert.equal(h.clientes.length,2);
  const l=soloPreparacion(h);
  assert.deepEqual(l.clientes,[{nombre:"CLIENTE B",codigo:"CLI002"}]);assert.deepEqual(l.lineas.map(x=>[x.c,x.q]),[[0,2.5],[0,4]]);
  assert.equal(esLactea(soloPreparacion(extraerHojas([dev])[0])),false);
  const r=resumenDia([{...h,peso_kg:1}],"2026-12-16");assert.equal(r.clientes,1);assert.equal(r.cargas[0].clientes,1);
  assert.match(readFileSync(new URL("../src/informe-lacteos-ui.mjs",import.meta.url),"utf8"),/conVisitas\(soloPreparacion\(h\)\)/);
});

test("guarda cada 20 cargas mientras lee y conserva lo que falla para reintentar",async()=>{
  const els=new Map(),el=()=>({textContent:"",className:"",value:"",hidden:false,disabled:false,innerHTML:"",on:{},addEventListener(t,f){this.on[t]=f;},setAttribute(){},replaceChildren(){},appendChild(){}});
  const $=id=>{if(!els.has(id))els.set(id,el());return els.get(id);};
  const antes=globalThis.document;globalThis.document={createElement:el,head:el()};
  try{
    const bd=new Set();let falla=false;
    const q={select:()=>q,eq:()=>q,order:()=>q,limit:async()=>({data:[]})};
    const client={from:()=>q,rpc:async(n,a)=>{if(falla)return {error:Error("sin red")};a.p_hojas.forEach(h=>bd.add(h.codigo));return {data:a.p_hojas.map(h=>({out_resultado:"nueva"}))};}};
    const inf=mountInformeLacteos({$,getClient:()=>client,imprimirHtml(){},esIosInstalada:()=>false});
    const pdf=i=>[A({carga:"LP26-9"+String(1000+i)})];
    for(let i=0;i<25;i++)await inf.leer(pdf(i),i+".pdf");
    assert.equal(bd.size,20);await inf.guardar();assert.equal(bd.size,25);
    assert.match($("lacteosGuardado").textContent,/^25 cargas nuevas guardadas$/);assert.equal($("lacteosFecha").value,"2026-12-16");
    falla=true;await inf.leer(pdf(50),"x.pdf");await inf.guardar();
    assert.match($("lacteosGuardado").textContent,/Reintentar guardado/);assert.equal($("lacteosReintentar").hidden,false);
    falla=false;$("lacteosReintentar").on.click();await new Promise(r=>setTimeout(r,20));
    assert.equal(bd.size,26);assert.equal($("lacteosReintentar").hidden,true);
    await inf.guardar();assert.match($("lacteosGuardado").textContent,/no se ha guardado nada/);
    await inf.leer([normal],"n.pdf");await inf.guardar();assert.equal(bd.size,26);assert.match($("lacteosGuardado").textContent,/1 carga normal no se guarda aquí/);
  }finally{globalThis.document=antes;}
});

// Carga normal: mucha bebida y algo de leche.
const normal=cliente(1,"BAR","CLI050",[...linea(210,"L05-P01","PRD0017617","LECHE FICTICIA","2","CAJA"),...linea(227,"A01","PRD0000011","CERVEZA FICTICIA","5","CAJA"),...linea(244,"A02","PRD0000012","AGUA FICTICIA","1","CAJA"),...total(300,"8")],{carga:"LP26-95000",rep:"CF102"});
// Hoja conjunta de clientes pequeños: sin nombre de cliente, con «Observaciones:» y «Nº visitas».
const conjunta=(rep,visitas,filas=[...linea(210,"L03-P01","PRD0017600","LECHE FICTICIA","20","CAJA"),...total(300,"20")])=>({number:1,items:[
  {text:"Repartidor: "+rep+" NOMBRE FICTICIO",x:23,y:118},{text:"Nº visitas:",x:23,y:130},{text:String(visitas),x:90,y:130},{text:"Huecos plts. camión: 0",x:190,y:130},{text:"Observaciones: REPARTO FICTICIO",x:190,y:142},
  {text:"Carga: Preventa, LP26-96000",x:23,y:94},{text:"Fecha carga: 16/12/26",x:200,y:94},{text:"15/12/2026 20:32",x:753,y:32},...cols(179),...filas]});
test("PDF mezclados: la decide el repartidor, en hojas por cliente y conjuntas",()=>{
  const t=(...p)=>clasificarHoja(extraerHojas(p)[0]);
  for(const rep of ["FC121","FC126","FC127","FC141","FC146"]){assert.equal(t(A({rep})),"si");assert.equal(t(conjunta(rep,3)),"si");}
  assert.equal(t(normal),"no");assert.equal(t(conjunta("CC100",3)),"no");
  // Nada raro se descarta en silencio: otro FC, un repartidor normal con yogures, o uno de los cinco sin lácteos.
  assert.equal(t(conjunta("FC150",3)),"duda");assert.equal(t(A({rep:"CF102"})),"duda");
  assert.equal(t(conjunta("FC126",1,[...linea(210,"A01","PRD0000011","CERVEZA FICTICIA","5","CAJA"),...total(300,"5")])),"duda");
});
test("hoja conjunta: cuenta sus visitas como entregas y no se mezcla con la hoja por cliente",()=>{
  const [h]=extraerHojas([conjunta("FC146",3)]),g=conVisitas(soloPreparacion(h));
  assert.deepEqual(h.problemas,[]);assert.equal(g.clientes.length,3);
  const r=resumenDia([{...g,peso_kg:192}],"2026-12-16");assert.equal(r.clientes,3);assert.equal(r.cargas[0].clientes,3);
  const misma=o=>elegirHojas(extraerHojas(o)).map(x=>x.lineas.reduce((n,l)=>n+l.q,0));
  assert.deepEqual(misma([A({carga:"LP26-96000",imp:"15/12/2026 20:32"}),conjunta("FC126",1)]),[1004]);
});
