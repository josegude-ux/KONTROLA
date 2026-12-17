import test from "node:test";
import assert from "node:assert/strict";
import {getReview,newReview,saveReview,markLine} from "../src/control-cargas-checklist.mjs";

function memoria(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))};}
const SCOPE="_visura_"+"a".repeat(24);
const prod=(sku,qty)=>({sku,location:"A0"+sku.slice(-1),description:"Art "+sku,qty,unit:"CAJA"});
const carga=(products,hash="a")=>({id:"LP26-23632",pdfHash:hash.repeat(64),verified:true,products});

test("hoja nueva sin nada comprobado: se puede verificar directamente",()=>{
 const st=memoria();
 const vieja=carga([prod("P1",2),prod("P2",8)]);
 saveReview(st,SCOPE,newReview(vieja));
 const {review,stale}=getReview(st,SCOPE,carga([prod("P1",2),prod("P2",9),prod("P3",1)],"b"));
 assert.equal(stale,false);
 assert.deepEqual(review.lines,{});
 assert.equal(review.hojaCambiada.descartadas,0);
});

test("hoja nueva: se conservan las líneas que no cambian y vuelve a pendiente lo cambiado",()=>{
 const st=memoria();
 const vieja=carga([prod("P1",2),prod("P2",8),prod("P3",5)]);
 let r=newReview(vieja);
 r=markLine(r,vieja,0,"ok");r=markLine(r,vieja,1,"ok");r=markLine(r,vieja,2,"incident",4,"falta 1");
 saveReview(st,SCOPE,{...r,closedAt:"2026-12-17T20:00:00Z"});
 const nueva=carga([prod("P0",1),prod("P1",2),prod("P2",10),prod("P3",5)],"b");
 const {review,stale}=getReview(st,SCOPE,nueva);
 assert.equal(stale,false);
 assert.equal(review.closedAt,null);
 assert.deepEqual(Object.keys(review.lines),["1","3"]);
 assert.equal(review.lines[3].status,"incident");
 assert.deepEqual({c:review.hojaCambiada.conservadas,d:review.hojaCambiada.descartadas,x:review.hojaCambiada.estabaCerrada},{c:2,d:1,x:true});
 assert.equal(review.sincronizado,false);
 // Se puede seguir marcando con la hoja nueva.
 assert.equal(markLine(review,nueva,0,"ok").lines[0].status,"ok");
});
