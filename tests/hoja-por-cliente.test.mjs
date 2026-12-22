import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {esHojaPorCliente,leerHojaPorCliente,mismaMercancia,recortesPorCliente} from "../src/hoja-por-cliente.mjs";
import {parseDocumentPages} from "../src/core.mjs";
import {cabeceraDesdePaginas} from "../src/cabecera-pdf.mjs";
import {payloadPublicacionPreparacion} from "../src/preparacion-publicacion.mjs";

// Disposición real de la «Hoja de carga agrupado por cliente», con datos ficticios.
const titulo={text:"Hoja de carga agrupado por cliente",x:23,y:32};
const columnas=y=>[{text:"Descripción",x:156,y},{text:"Nº lote",x:407,y},{text:"Total",x:591,y:y-10},{text:"Prevista",x:619,y:y-1},{text:"Cód. ud.1",x:745,y}];
const linea=(y,loc,sku,desc,q,ud)=>[{text:(loc?loc+" ":"")+sku,x:loc?29:68,y},{text:desc,x:156,y},{text:q,x:607,y},{text:ud,x:725,y}];
const total=(y,v)=>[{text:"TOTAL:",x:466,y},{text:v,x:600,y},{text:"0",x:660,y},{text:"CONFORMIDAD CARGA",x:144,y:y+35}];
const inicio=(number,nombre,cli,filas,{carga="LP26-90001",camion="CR1234ABC FURGON-VOLDIS-6G",rep="FC126 ANA FICTICIA, CC10 LUIS FICTICIO"}={})=>({number,width:842,height:595,items:[titulo,
 {text:"Repartidor: "+rep,x:522,y:70},{text:nombre,x:522,y:82},{text:"CALLE FALSA 1",x:522,y:94},{text:cli,x:522,y:106},
 {text:"Peso carga: 1.475,99",x:289,y:93},{text:"Cab carga: Preventa, "+carga,x:23,y:130},{text:"Fecha carga: 16/12/26",x:289,y:130},{text:"Nº copias impresas: 0",x:735,y:130},
 {text:"Camión: "+camion,x:23,y:142},{text:"Matrícula:1234ABC",x:237,y:142},{text:"15/12/2026 17:56",x:753,y:32},...columnas(179),{text:"M E R C A N C Í A",x:344,y:193},...filas]});
const sigue=(number,filas)=>({number,width:842,height:595,items:[titulo,{text:"15/12/2026 17:56",x:753,y:32},...filas]});
const hoja=o=>[
 inicio(1,"BAR UNO","CLI0000001",[...linea(210,"","PRD0000009","DEV. YOGUR FICTICIO","-7","UD"),...linea(227,"L02-P01","PRD0000002","LECHE FICTICIA","2","CAJA")],o),
 sigue(2,[...columnas(93),{text:"M E R C A N C Í A",x:344,y:107},...linea(124,"ZFRIO","PRD0000003","NATA FICTICIA","3","BRIK"),...total(200,"-2")]),
 sigue(3,[{text:"Operario almacén",x:49,y:72},{text:"Cab carga: Preventa, LP26-90001",x:51,y:105},{text:"Repartidor",x:49,y:136}]),
 inicio(4,"BAR DOS","CLI0000002",[...linea(210,"A00-P04","PRD0000001","REFRESCO FICTICIO","5","CAJA"),...linea(227,"L02-P01","PRD0000002","LECHE FICTICIA","4","CAJA"),...total(270,"9")],o)
];

test("reconoce el formato y no confunde la hoja normal",()=>{
 assert.equal(esHojaPorCliente(hoja()),true);
 assert.equal(esHojaPorCliente([{number:1,width:600,items:[{text:"Hoja de carga",x:1,y:1},{text:"Almacén: COR_01_COR",x:1,y:9}]}]),false);
});

test("una sola carga: junta los clientes, suma cada referencia y deja fuera las devoluciones",()=>{
 const r=leerHojaPorCliente(hoja(),"x.pdf");
 assert.deepEqual([r.id,r.weight,r.date,r.plate,r.visits,r.refs,r.palletsLarge],["LP26-90001",1475.99,"16/12/2026","1234ABC",2,3,6]);
 assert.equal(r.driver,"FC126 ANA FICTICIA, CC10 LUIS FICTICIO");
 assert.deepEqual(r.products.map(p=>[p.location,p.sku,p.qty,p.unit]),[["A00-P04","PRD0000001",5,"CAJA"],["L02-P01","PRD0000002",6,"CAJA"],["ZFRIO","PRD0000003",3,"BRIK"]]);
 assert.deepEqual([r.declaredTotal,r.actualTotal,r.verified,r.porCliente,r.warehouse],[14,14,true,true,"COR_01_COR"]);
});

test("si un cliente no cuadra con su total, la carga no se da por buena",()=>{
 const p=hoja();p[3].items.find(i=>i.text==="9").text="10";
 const r=leerHojaPorCliente(p,"x.pdf");
 assert.equal(r.verified,false);assert.match(r.warnings.join(),/BAR DOS/);
});

test("rechaza con un aviso claro: varias cargas, solo devoluciones y Ferrol",()=>{
 const otra=inicio(5,"BAR TRES","CLI0000003",[...linea(210,"A00-P04","PRD0000001","REFRESCO","1","CAJA"),...total(270,"1")],{carga:"LP26-90002"});
 assert.throws(()=>leerHojaPorCliente([...hoja(),otra],"x.pdf"),/varias cargas/);
 assert.throws(()=>leerHojaPorCliente([inicio(1,"BAR","CLI0000001",[...linea(210,"","PRD0000009","DEV. YOGUR","-7","UD"),...total(270,"-7")])],"x.pdf"),/solo lleva devoluciones/);
 assert.throws(()=>leerHojaPorCliente(hoja({camion:"FR1234ABC FURGON"}),"x.pdf"),/Ferrol/);
});

test("el servidor recibe una carga que cumple su contrato y con el repartidor limpio",()=>{
 const pages=hoja(),r=parseDocumentPages(pages,"LP26-90001.pdf",{warehouse:"COR_01_COR"}),c=payloadPublicacionPreparacion(r);
 assert.equal(c.codigo,"LP26-90001");assert.equal(c.fecha,"2026-12-16");assert.equal(c.referencias,c.productos.length);
 assert.equal(c.declared_total,c.actual_total);assert.equal(c.parser_metadata.verified,true);assert.equal(c.parser_metadata.mixed_warehouse,false);
 assert.throws(()=>parseDocumentPages(pages,"LP26-90001.pdf",{warehouse:"COR_02_NAR"}),/COR_02_NAR/);
 const cab=cabeceraDesdePaginas(pages,"LP26-90001");
 assert.deepEqual([cab.repartidor,cab.acompanante,cab.destino],["ANA FICTICIA","LUIS FICTICIO","CORUÑA"]);
});

test("impresión: todas las páginas con mercancía, cortadas tras su total y sin la de firmas",()=>{
 const r=recortesPorCliente(hoja());
 assert.deepEqual(r.map(x=>[x.number,x.cliente,x.continua]),[[1,"BAR UNO",false],[2,"BAR UNO",true],[4,"BAR DOS",false]]);
 assert.equal(r[0].bottom,null);assert.ok(r[1].bottom>200&&r[1].bottom<230);assert.ok(r[2].bottom>270&&r[2].bottom<300);
});

test("la misma carga en los dos formatos se reconoce como igual, sin importar el orden",()=>{
 const r=leerHojaPorCliente(hoja(),"x.pdf");
 const normal={...r,porCliente:undefined,products:[...r.products].reverse().concat({sku:"PRD0000077",location:"",qty:0,unit:""})};
 assert.equal(mismaMercancia(normal,r),true);
 assert.equal(mismaMercancia({...normal,date:"17/12/2026"},r),false);
 assert.equal(mismaMercancia({...normal,plate:"9999ZZZ"},r),false);
 assert.equal(mismaMercancia({...normal,products:r.products.slice(1)},r),false);
});

test("el panel usa el lector por cliente y el módulo va en la app sin conexión",()=>{
 const panel=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
 assert.match(panel,/from "\.\/src\/hoja-por-cliente\.mjs"/);
 assert.ok(readFileSync(new URL("../sw.js",import.meta.url),"utf8").includes('"./src/hoja-por-cliente.mjs"'));
});
