import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {puedeRevisar,cargasServidorPorId,cargaAdmiteIncidencias,productosDeCarga,buscarProductos,cantidadValida,
 validarBorrador,parametrosAnotar,diferencia,preparadaDe,csvResumen,resumenPorTipo,medidasFoto} from "../src/incidencias-recepcion.mjs";

const load={id:"LP26-23480",pdfHash:"A".repeat(64),products:[
 {sku:"prd0001234",description:"AGUA 33CL",qty:8,unit:"UD"},
 {sku:"PRD0001234",description:"AGUA 33CL",qty:4,unit:"UD"},
 {sku:"PRD0005555",description:"CERVEZA 1L",qty:3,unit:"CAJA"}]};

test("solo responsable y administrador revisan",()=>{
 assert.equal(puedeRevisar({rol:"operario"}),false);
 assert.equal(puedeRevisar({rol:"responsable"}),true);
 assert.equal(puedeRevisar({rol:"administrador"}),true);
 assert.equal(puedeRevisar({rol:"responsable",activo:false}),false);
});

test("une la carga del móvil con su fila del servidor por código y PDF",()=>{
 const filas=[{id:"x",codigo:"LP26-23480",pdf_hash:"a".repeat(64),estado:"finalizada"},{id:"y",codigo:"LP26-23480",pdf_hash:"b".repeat(64),estado:"finalizada"}];
 const m=cargasServidorPorId([load,{id:"LP26-00001",pdfHash:"c".repeat(64)}],filas);
 assert.equal(m.get("LP26-23480").id,"x");
 assert.equal(m.has("LP26-00001"),false);
 assert.equal(cargaAdmiteIncidencias({estado:"finalizada"}),true);
 assert.equal(cargaAdmiteIncidencias({estado:"en_preparacion"}),false);
});

test("productos de la carga: suma líneas repetidas; es la cantidad preparada, no stock",()=>{
 const p=productosDeCarga(load);
 assert.deepEqual(p.map(x=>[x.sku,x.preparada]),[["PRD0001234",12],["PRD0005555",3]]);
 assert.equal(buscarProductos(p,"cerveza").length,1);
 assert.equal(buscarProductos(p,"").length,2);
});

test("falta: preparada 12, recibida 10, diferencia 2",()=>{
 const [agua]=productosDeCarga(load);
 const b={tipo:"falta",producto:agua,cantidad:"10",comentario:""};
 assert.deepEqual(validarBorrador(b),[]);
 assert.equal(diferencia(b),2);
 const r=parametrosAnotar(b,"carga-id","op-id");
 assert.equal(r.p_preparada,12);assert.equal(r.p_cantidad,10);assert.equal(r.p_tipo,"falta");
 assert.equal(r.p_erroneo_sku,null);
 assert.match(validarBorrador({...b,cantidad:"12"}).join(" "),/menor que la preparada/);
 assert.deepEqual(validarBorrador({...b,cantidad:"0"}),[]);
 assert.match(validarBorrador({...b,producto:{sku:"LIBRE"}}).join(" "),/producto de la carga/);
});

test("sobrante: fuera de la carga cuenta como 0 preparadas",()=>{
 const b={tipo:"sobrante",producto:{sku:"PRD9",descripcion:"",unidad:""},cantidad:"3"};
 assert.equal(preparadaDe(b),0);
 assert.equal(diferencia(b),3);
 assert.deepEqual(validarBorrador(b),[]);
 assert.equal(parametrosAnotar(b,"c","o").p_preparada,null);
 const [agua]=productosDeCarga(load);
 assert.match(validarBorrador({tipo:"sobrante",producto:agua,cantidad:"11"}).join(" "),/mayor que la preparada/);
});

test("cambiado exige el producto metido por error y distinto",()=>{
 const [agua,cerveza]=productosDeCarga(load);
 assert.match(validarBorrador({tipo:"cambiado",producto:agua,cantidad:"1"}).join(" "),/por error/);
 assert.match(validarBorrador({tipo:"cambiado",producto:agua,erroneo:{sku:"prd0001234"},cantidad:"1"}).join(" "),/distinto/);
 const b={tipo:"cambiado",producto:agua,erroneo:cerveza,cantidad:"1"};
 assert.deepEqual(validarBorrador(b),[]);
 assert.equal(parametrosAnotar(b,"c","o").p_erroneo_sku,"PRD0005555");
});

test("rotura y cantidades",()=>{
 assert.match(validarBorrador({tipo:"rotura",producto:{sku:"A"},cantidad:"0"}).join(" "),/mayor que cero/);
 assert.equal(cantidadValida("2,5"),2.5);
 assert.equal(cantidadValida("-1"),null);
 assert.equal(cantidadValida("0",{cero:true}),0);
 assert.match(validarBorrador({}).join(" "),/tipo/);
});

test("resumen y Excel sin fórmulas peligrosas",()=>{
 const filas=[{tipo:"falta",codigo:"LP26-1",producto_sku:"P",producto_descripcion:"=HYPERLINK(1)",cantidad:2,cantidad_preparada:12,cantidad_recibida:10,unidad:"UD",anotado_nombre:"Ana",anotado_en:"2026-12-16T08:00:00Z",estado:"pendiente",comentario:"",revision_comentario:""}];
 assert.deepEqual(resumenPorTipo(filas),{falta:1,cambiado:0,sobrante:0,rotura:0});
 const csv=csvResumen(filas);
 assert.match(csv,/Cantidad preparada;Cantidad recibida/);
 assert.match(csv,/"'=HYPERLINK\(1\)"/);
 assert.match(csv,/;12;10;2;/);
});

test("fotos reducidas a 1600 px como máximo",()=>{
 assert.deepEqual(medidasFoto(4000,3000),{ancho:1600,alto:1200});
 assert.deepEqual(medidasFoto(800,600),{ancho:800,alto:600});
});

test("sin Business Central ni existencias en el código nuevo",()=>{
 for(const f of ["src/incidencias-recepcion.mjs","src/incidencias-recepcion-ui.mjs","supabase/migrations/20261216020000_visura_incidencias_recepcion.sql"]){
  const s=readFileSync(new URL("../"+f,import.meta.url),"utf8");
  assert.doesNotMatch(s,/inventa\.|bc_import|existencias/i,f);
 }
});

test("la migración solo crea cosas nuevas y no toca kontrola_incidencias",()=>{
 const s=readFileSync(new URL("../supabase/migrations/20261216020000_visura_incidencias_recepcion.sql",import.meta.url),"utf8").split("\n").filter(l=>!l.trim().startsWith("--")).join("\n");
 assert.doesNotMatch(s,/alter table public\.(kontrola|visura_p3)|drop |kontrola_incidencias/i);
 assert.match(s,/create table public\.visura_inc_incidencias/);
 assert.match(s,/create table public\.visura_inc_eventos/);
});
