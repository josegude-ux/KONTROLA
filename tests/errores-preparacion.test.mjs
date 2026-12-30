import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {crearErrores,tipoPorCantidad,textoError,registrable} from "../src/errores-preparacion.mjs";
import {resumenErrores,erroresHTML,periodosErrores} from "../src/informe-preparadores.mjs";

const mem=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};};
const load={id:"LP26-71001",pdfHash:"c".repeat(64),products:[{sku:"A",description:"ART A",qty:11,unit:"CAJA"}]};

test("Tipo de fallo por cantidad y texto corto",()=>{
 assert.equal(tipoPorCantidad(11,10),"falta");
 assert.equal(tipoPorCantidad(2,3),"sobra");
 assert.equal(textoError({tipo:"falta",cantidad_pedida:11,cantidad_encontrada:10,motivo:"despiste"}),"Faltaban 1 (11 → 10) · Despiste");
 assert.equal(textoError({tipo:"roto",cantidad_pedida:5,cantidad_encontrada:4,motivo:""}),"Roto o dañado (5 → 4)");
 assert.ok(registrable(load));assert.ok(!registrable({id:"X",pdfHash:"1"}));
});

test("Registrar y anular van al servidor; sin red quedan en cola",async()=>{
 const llamadas=[];let caido=true;
 const client={rpc:async(n,a)=>{llamadas.push([n,a]);return caido?{error:{message:"Failed to fetch"}}:{error:null};},
  from:()=>({select(){return this;},eq(){return this;},limit:async()=>({data:[{linea:0,cantidad_pedida:11,cantidad_encontrada:10,tipo:"falta",motivo:"",anulado:false}],error:null})})};
 const e=crearErrores({client,storage:mem(),scope:"_visura_"+"a".repeat(24)});
 e.registrar(load,0,load.products[0],{cantidad:10,tipo:"falta",motivo:"lectura"});
 await e.enviar();
 assert.equal(e.pendientes(),1,"sin red se queda en la cola");
 assert.equal(e.local(load).get(0).motivo,"lectura","se ve en el aparato aunque no haya llegado");
 caido=false;
 const m=await e.descargar(load);
 assert.equal(e.pendientes(),0);
 const [nombre,args]=llamadas.at(-1);
 assert.equal(nombre,"visura_p3_error_registrar");
 assert.equal(args.p_pedida,11);assert.equal(args.p_encontrada,10);assert.equal(args.p_tipo,"falta");assert.equal(args.p_motivo,"lectura");
 assert.equal(m.get(0).tipo,"falta");
 e.anular(load,0);await e.enviar();
 assert.equal(llamadas.at(-1)[0],"visura_p3_error_anular");
});

test("Informe: % de errores sobre líneas controladas, sin existencias aparte",()=>{
 const p=periodosErrores("2026-12-18");
 assert.deepEqual(p.map(x=>x.clave),["dia","mes","anio"]);
 const r=resumenErrores(p.map(x=>({...x,filas:[{nombre:"PEPE",cargas:2,lineas:40,errores:2,faltas:2,sobras:0,cambiados:0,rotos:0,sin_existencias:1},{nombre:"ANA",cargas:1,lineas:10,errores:0}]})),
  [{preparador_nombre:"PEPE",codigo:"LP26-71001",descripcion:"ART A",cantidad_pedida:11,cantidad_encontrada:10,tipo:"falta",motivo:"despiste",controlador_nombre:"JOSE"}]);
 assert.equal(r.filas[0].nombre,"PEPE");
 assert.equal(r.filas[0].valores[0].pct,5);
 assert.equal(r.periodos[0].sinEx,1);
 const html=erroresHTML(r);
 assert.match(html,/Errores de preparación/);assert.match(html,/5,0 %/);assert.match(html,/2 de 40 líneas/);
 assert.match(html,/no cuenta para el preparador/);assert.match(html,/Errores del día/);assert.match(html,/Despiste/);
 assert.match(erroresHTML({error:"sin red"}),/sin red/);
});

test("Control de Cargas: preparador obligatorio y errores conectados",()=>{
 const ui=readFileSync(new URL("../src/control-cargas-checklist-ui.mjs",import.meta.url),"utf8");
 assert.match(ui,/const faltaPrep=Boolean\(errores\)&&sincronizable\(load\)&&!review\.closedAt&&!preparador;/);
 assert.match(ui,/const allowed=verificationAllowed\(load\)&&!stale&&!faltaPrep;/);
 assert.match(ui,/data-elegir-prep/);assert.match(ui,/data-final-anular/);
 assert.match(ui,/errores\.registrar\(load,index/);
 assert.match(ui,/status==="pending"&&before\?\.status==="incident"\)errores\.anular/);
 const app=readFileSync(new URL("../src/app.mjs",import.meta.url),"utf8");
 assert.match(app,/servidor,errores,elegirPreparador,fotos,archivadas,nombres\}\)/);
 const sql=readFileSync(new URL("../supabase/migrations/20261217190911_visura_p3_errores_preparacion.sql",import.meta.url),"utf8");
 assert.match(sql,/PREPARADOR_OBLIGATORIO/);assert.match(sql,/YA_TIENE_PREPARADOR/);
 assert.ok(readFileSync(new URL("../sw.js",import.meta.url),"utf8").includes('"./src/errores-preparacion.mjs"'));
});
