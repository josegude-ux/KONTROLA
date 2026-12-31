import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {leerFacturas,agruparPorCarga,subirFacturas,textoClientes} from "../src/facturas-cliente.mjs";
import {lugarDeFila,cantidadEnCarga} from "../src/prepara-consulta.mjs";

// Datos inventados con la disposición real del PDF: la página trae el documento dos veces.
function copia(x0,{num,cli,nombre,tel="600000001",pag=1,filas,fin=true,carga="LP26-90001"}){
  const t=(x,y,text)=>({x:x0+x,y,text});
  const out=[t(0,203,"Código"),t(127,203,"Descripción"),t(249,203,"Cant."),t(279,203,"Precio U."),
    t(156,25,"FACTURA:"),t(202,25,num),t(261,25,"Fecha:"),t(290,25,"30/12/2026"),t(367,25,"Pág. "+pag),t(156,45,"TITULAR S.L. - B00000000"),
    t(156,69,"Dirección entrega: Cliente: "+cli),t(155,83,nombre),t(155,94,"CALLE 1"),t(155,127,"A CORUÑA"),t(207,127,tel),
    t(2,146,"Carga"),t(2,158,carga),t(59,146,"Matrícula"),t(59,158,"0000AAA")];
  let y=212;
  for(const [s,d,q,d2] of filas){out.push(t(2,y,s),t(52,y,d),t(q.length>5?247:252,y,q),t(290,y,"9,99"));if(d2){y+=10;out.push(t(52,y,d2));}y+=10;}
  if(fin)out.push(t(27,390,"CLA"),t(27,400,"1,00"),t(0,455,"ABONOS / CARGOS"));
  return out;
}
const pagina=(number,d)=>({number,width:842,items:[...copia(9,d),...copia(430,d)]});
const A={num:"FP26-1",cli:"CLI0000001",nombre:"BAR UNO"};
const paginas=[
  pagina(1,{...A,filas:[["PRD0000001","VINO 75CL","5,00","CAJA 6U"],["PRD0000001","VINO 75CL","1,00","CAJA 6U"],["PRD0000009","ENVASES CAJA RET","-3,00"]],fin:false}),
  pagina(2,{...A,pag:2,filas:[["PRD0000002","AGUA 50CL","1.012,00"]]}),
  pagina(3,{num:"ANC26-7",cli:"CLI0000002",nombre:"BAR DOS",tel:"981.66259",filas:[["PRD0000001","VINO 75CL","-2,00"]]}),
  pagina(4,{num:"ANC26-7",cli:"CLI0000001",nombre:"BAR UNO",filas:[["PRD0000002","AGUA 50CL","-1,00"]]})];

test("suma por cliente sin duplicar, separa abonos y deja fuera envases, NIF y precios",()=>{
  const [c,...resto]=agruparPorCarga(leerFacturas([...paginas,...paginas]));
  assert.equal(resto.length,0);
  assert.deepEqual(c,{codigo:"LP26-90001",fecha:"2026-12-30",documentos:3,problemas:[],
    clientes:[{codigo:"CLI0000001",nombre:"BAR UNO",direccion:"CALLE 1",telefono:"600000001"},{codigo:"CLI0000002",nombre:"BAR DOS",direccion:"CALLE 1",telefono:"981.66259"}],
    lineas:[{c:0,s:"PRD0000001",d:"VINO 75CL CAJA 6U",q:6,a:0},{c:0,s:"PRD0000002",d:"AGUA 50CL",q:1012,a:1},{c:1,s:"PRD0000001",d:"VINO 75CL",q:0,a:2}]});
});
test("última página con solo totales, código de otro proveedor en cajas y dirección sin contacto",()=>{
  const total=[...copia(9,{...A,pag:2,filas:[]}),...copia(430,{...A,pag:2,filas:[]})].filter(i=>!/^(Código|Descripción|Cant\.|Precio U\.)$/.test(i.text));
  const otro=pagina(3,{num:"CP 2612009",cli:"CLI0000003",nombre:"BAR TRES",filas:[["31004","LECHE PET 1,5L CAJA 6U","132,00"]]});
  for(const [y,a,b] of [[94,"CALLE 1","ANA"],[105,"","CALLE MAYOR 3"],[116,"","15001 A CORUÑA"]])for(const x0 of [9,430]){
    const i=otro.items.find(i=>a&&i.y===y&&i.x===x0+155);if(i)i.text=b;else otro.items.push({x:x0+155,y,text:b});}
  const suyo=pagina(4,{num:"FP26-9",cli:"CLI0000003",nombre:"BAR TRES",filas:[["PRD0000031","LECHE PET 1,5L CAJA 6U","2,00"]]});
  const [c]=agruparPorCarga(leerFacturas([pagina(1,{...A,filas:[["PRD0000001","VINO 75CL","5,00"]],fin:false}),{number:2,width:842,items:total},otro,suyo]));
  assert.deepEqual(c.problemas,[]);
  assert.deepEqual(c.lineas.map(l=>[l.c,l.s,l.q]),[[0,"PRD0000001",5],[1,"PRD0000031",24]]);
  assert.equal(c.clientes[1].direccion,"CALLE MAYOR 3, 15001 A CORUÑA");
});
test("no da por bueno un PDF con páginas que faltan",()=>{
  for(const p of [[paginas[0]],[paginas[1]]])assert.match(agruparPorCarga(leerFacturas(p))[0].problemas[0],/faltan páginas de FP26-1/);
  assert.deepEqual(leerFacturas([{number:1,items:[{x:1,y:1,text:"Hoja de carga"}]}]),[]);
});
test("subida: un PDF por carga, pregunta antes de quitar facturas y avisa de lo no guardado",async()=>{
  const envios=[];
  const client={rpc:async(n,p)=>{envios.push([n,p.p_forzar]);return {data:p.p_forzar?"actualizada":"menos",error:null};}};
  const base={client,almacen:"COR_01_COR",archivos:[{name:"a.pdf"},{name:"otro.pdf"}],leerPaginas:async f=>f.name==="a.pdf"?paginas:[]};
  const no=await subirFacturas({...base,confirmar:()=>false});
  assert.equal(no.guardadas,0);assert.match(no.texto,/Sin cambios: LP26-90001 · No es el PDF de facturas: otro\.pdf/);
  const si=await subirFacturas({...base,confirmar:()=>true});
  assert.equal(si.guardadas,1);assert.deepEqual(envios.map(e=>e[1]),[false,false,true]);
  const mal=await subirFacturas({...base,confirmar:()=>true,client:{rpc:async()=>({error:{code:"PGRST202",message:"Could not find the function"}})}});
  assert.match(mal.texto,/NO guardado: LP26-90001 \(falta activar/);assert.ok(mal.error);
});
test("texto bajo cada artículo: clientes, descuadre y PDF sin subir",()=>{
  const r=textoClientes([{n:"BAR DOS",q:0,a:2,t:""},{n:"BAR UNO",q:4,a:0,t:"600"}],5,"CAJA");
  assert.deepEqual(r.lineas.map(l=>l.nombre+": "+l.cantidad),["BAR UNO: 4 CAJA","BAR DOS: abono de 2"]);
  assert.match(r.aviso,/lleva 5 CAJA y las facturas suman 4/);
  assert.equal(textoClientes([{n:"BAR UNO",q:4,a:0}],4).aviso,"");
  assert.match(textoClientes(undefined,4).aviso,/falta subir/);
  assert.match(textoClientes([],1).aviso,/Ningún cliente/);
});
test("en una carga preparada o en su día, la ubicación es el camión",()=>{
  const r={matricula:"0000AAA",repartidor:"LEO",ubicacion:"I02-P02",fecha:"2026-12-31",preparada:false};
  assert.equal(lugarDeFila(r,"2026-12-30"),"Ubicación en almacén: I02-P02 · Irá en el camión 0000AAA (LEO)");
  assert.equal(lugarDeFila(r,"2026-12-31"),"Ubicación: camión 0000AAA (LEO)");
  assert.equal(lugarDeFila({...r,preparada:true},"2026-12-30"),"Ubicación: camión 0000AAA (LEO)");
  assert.equal(cantidadEnCarga([{carga:"L",sku:"S",cantidadCarga:1.5},{carga:"L",sku:"S",cantidadCarga:2}],{carga:"L",sku:"S"}),3.5);
});
test("el módulo está disponible sin conexión",()=>{
  assert.ok(readFileSync(new URL("../sw.js",import.meta.url),"utf8").includes('"./src/facturas-cliente.mjs"'));
});
