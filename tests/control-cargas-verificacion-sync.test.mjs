import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fusionar,opsIniciales,crearSyncVerificacion,sincronizable,COLA_PREFIX} from "../src/control-cargas-verificacion-sync.mjs";
import {getReview,saveReview,markLine,reviewKey} from "../src/control-cargas-checklist.mjs";

const scope="_visura_"+"b".repeat(24);
const H="c".repeat(64);
const load={id:"LP26-70001",pdfHash:H,verified:true,products:[{sku:"A",qty:2,unit:"CAJA"},{sku:"B",qty:5,unit:"CAJA"},{sku:"C",qty:1,unit:"UD"}]};
const mem=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),m};};

test("Fusión: lo del servidor + lo que este móvil no ha podido enviar",()=>{
 const {review}=getReview(mem(),scope,load);
 const r=fusionar(review,[{linea:0,estado:"ok",en:"t1",actor_nombre:"ANA"},{linea:1,estado:"incident",cantidad:"3",nota:"faltan",en:"t1"}],null,
  [{tipo:"marcar",linea:0,estado:"pending"},{tipo:"marcar",linea:2,estado:"ok",en:"t2"}]);
 assert.equal(r.lines[0],undefined);
 assert.equal(r.lines[1].status,"incident");assert.equal(r.lines[1].actualQty,3);
 assert.equal(r.lines[2].status,"ok");
 assert.equal(r.closedAt,null);assert.equal(r.sincronizado,true);
 const c=fusionar(review,[],{en:"t9",incidencias_aceptadas:true},[]);
 assert.equal(c.closedAt,"t9");assert.equal(c.incidentsAccepted,true);
});
test("Marcas de antes de compartir: se suben una vez, cierre incluido",()=>{
 const st=mem();
 let {review}=getReview(st,scope,load);
 review=markLine(review,load,0,"ok");review=markLine(review,load,1,"incident",4,"x");
 const ops=opsIniciales(load,{...review,closedAt:"t5",incidentsAccepted:true});
 assert.deepEqual(ops.map(o=>o.tipo+":"+(o.linea??"")+":"+(o.estado??"")),["marcar:0:ok","marcar:1:incident","cerrar::"]);
 assert.equal(ops[1].cantidad,4);
});
test("Sin código LP o sin huella de PDF no se comparte",()=>{
 assert.ok(sincronizable(load));
 assert.ok(!sincronizable({id:"LP26-70001"}));
 assert.ok(!sincronizable({id:"X",pdfHash:H}));
});

function fakeClient(server){
 const calls=[];
 const q=tabla=>{const f={};const b={select(){return b;},eq(k,v){f[k]=v;return b;},in(k,v){f[k]=v;return b;},limit(){return b;},
  then(res){const rows=server[tabla].filter(r=>f.codigo.includes(r.codigo));return Promise.resolve({data:rows,error:null}).then(res);}};return b;};
 return {calls,from:q,rpc:async(n,a)=>{calls.push([n,a]);
  if(server.offline)return {error:{message:"Failed to fetch"}};
  if(n==="visura_p3_verif_marcar"){server.visura_p3_verif_lineas=server.visura_p3_verif_lineas.filter(r=>!(r.codigo===a.p_codigo&&r.linea===a.p_linea));
   if(a.p_estado!=="pending")server.visura_p3_verif_lineas.push({codigo:a.p_codigo,pdf_hash:a.p_pdf_hash,linea:a.p_linea,estado:a.p_estado,cantidad:a.p_cantidad,nota:a.p_nota,en:a.p_en});}
  else server.visura_p3_verif_cierres.push({codigo:a.p_codigo,pdf_hash:a.p_pdf_hash,incidencias_aceptadas:a.p_incidencias,en:"cierre"});
  return {data:true,error:null};}};
}
test("Dos móviles: lo que marca uno aparece en el otro; sin red queda en cola",async()=>{
 const server={visura_p3_verif_lineas:[],visura_p3_verif_cierres:[]};
 const c=fakeClient(server);
 const a=mem(),b=mem();
 a.setItem("control_cargas_prueba_integrada_2"+scope,JSON.stringify([load]));
 // Móvil A ya tenía marcas de antes: se suben al sincronizar por primera vez.
 let {review}=getReview(a,scope,load);review=markLine(review,load,0,"ok");saveReview(a,scope,review);
 const sa=crearSyncVerificacion({client:c,storage:a,scope});
 await sa.descargar([load]);await sa.enviar();
 assert.equal(server.visura_p3_verif_lineas.length,1);
 // Móvil B (mismo usuario, otro aparato) arranca a cero y recibe la marca.
 const sb=crearSyncVerificacion({client:c,storage:b,scope});
 assert.equal(await sb.descargar([load]),true);
 assert.equal(getReview(b,scope,load).review.lines[0].status,"ok");
 // B marca otra línea; A la ve.
 sb.marcar(load,1,"incident",3,"rota");await sb.enviar();
 await sa.descargar([load]);
 assert.equal(getReview(a,scope,load).review.lines[1].actualQty,3);
 // Sin red: la marca se queda en la cola y se ve en el propio móvil.
 server.offline=true;
 sa.marcar(load,2,"ok");await sa.enviar();
 assert.equal(sa.pendientes(),1);
 const r=getReview(a,scope,load).review;saveReview(a,scope,markLine(r,load,2,"ok"));
 server.offline=false;
 await sa.descargar([load]);
 assert.equal(sa.pendientes(),0);
 assert.equal(server.visura_p3_verif_lineas.length,3);
 // Cierre compartido.
 sa.cerrar(load,true);await sa.enviar();
 await sb.descargar([load]);
 assert.ok(getReview(b,scope,load).review.closedAt);
});
test("La app conecta la verificación compartida",()=>{
 const ui=readFileSync(new URL("../src/control-cargas-checklist-ui.mjs",import.meta.url),"utf8");
 const app=readFileSync(new URL("../src/app.mjs",import.meta.url),"utf8");
 const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
 assert.match(ui,/verificacion\?\.marcar\(load,index,status,quantity,note,next\.updatedAt\)/);
 assert.match(ui,/verificacion\?\.cerrar\(/);
 assert.match(app,/crearSyncVerificacion\(\{client,storage:localStorage,scope\}\)/);
 assert.ok(sw.includes('"./src/control-cargas-verificacion-sync.mjs"'));
 const sql=readFileSync(new URL("../supabase/migrations/20261216230000_visura_p3_verificacion_compartida.sql",import.meta.url),"utf8");
 assert.match(sql,/create table public\.visura_p3_verif_lineas/);
 assert.doesNotMatch(sql,/alter table public\.(?!visura_p3_verif)/);
});
