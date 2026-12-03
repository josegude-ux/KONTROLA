import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../lab/visura-prepara-impresion-r7.html',import.meta.url),'utf8');
const start=html.indexOf('const escHojaFrio='),end=html.indexOf('// LAB R4:',start);
const {planHojasFrioCoruna,htmlHojaFrioCoruna}=new Function(html.slice(start,end)+';return {planHojasFrioCoruna,htmlHojaFrioCoruna};')();
const load=(id,destination,n)=>({id,destination,driver:'REPARTIDOR FICTICIO',plate:'1234ABC',hasCor:true,verified:true,cold:Array.from({length:n},(_,i)=>({location:'ZFRIO',qty:i+1,description:'PRODUCTO '+i,unit:'CAJA'}))});
test('ambos destinos, sin frío, 43 líneas y conservación de cantidades',()=>{
 const a=load('LP26-10001','CORUÑA',1),b=load('LP26-10002','FERROL',43),c=load('LP26-10003','FERROL',0);
 const sheets=planHojasFrioCoruna({reports:[{destination:'CORUÑA',loads:[a]},{destination:'FERROL',loads:[b,c]}]});
 assert.deepEqual(sheets.map(s=>[s.id,s.destino,s.products.length]),[[a.id,'CORUÑA',1],[b.id,'FERROL',42],[b.id,'FERROL',1]]);
 assert.deepEqual(sheets.slice(1).flatMap(s=>s.products.map(p=>p.qty)),b.cold.map(p=>p.qty));
 assert.match(htmlHojaFrioCoruna(sheets[1]),/PRODUCTOS DE FRÍO FERROL/);
 assert.match(htmlHojaFrioCoruna(sheets[0]),/PRODUCTOS DE FRÍO CORUÑA/);
 assert.match(htmlHojaFrioCoruna(sheets[2]),/>43\.</);
});
test('no mezcla destinos ni genera hojas de cargas no acreditadas',()=>{
 const a=load('LP26-10001','CORUÑA',1);
 assert.throws(()=>planHojasFrioCoruna({reports:[{destination:'FERROL',loads:[a]}]}),/Destino/);
 assert.throws(()=>planHojasFrioCoruna({reports:[{destination:'CORUÑA',loads:[{...a,verified:false}]}]}),/acreditado/);
});
