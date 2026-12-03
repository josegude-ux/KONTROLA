import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {operationalState} from '../src/r7-operational-state.mjs';
import {sourceSignature} from '../src/control-cargas-checklist.mjs';
const html=readFileSync(new URL('../lab/visura-prepara-impresion-r7.html',import.meta.url),'utf8');
const load={id:'LP26-10001',pdfHash:'v1',listadoGeneradoAt:'2026-12-03',listadoGeneradoHash:'v1',verified:true,products:[{sku:'A',qty:1,unit:'CAJA'},{sku:'B',qty:2,unit:'CAJA'}]};
const review={loadId:load.id,sourceSignature:sourceSignature(load),closedAt:'2026-12-03',lines:{0:{status:'ok'},1:{status:'ok'}}};
test('control cerrado solo con firma vigente y comprobación total',()=>{
 assert.equal(operationalState(load,review,sourceSignature(load)).state,'closed');
 for(const changed of [{...load,pdfHash:'v2'},{...load,products:[{sku:'C',qty:1,unit:'CAJA'}]}]){
  assert.notEqual(operationalState(changed,review,sourceSignature(changed)).state,'closed');
 }
 assert.equal(operationalState(load,{...review,lines:{0:{status:'ok'}}},sourceSignature(load)).state,'review');
 assert.equal(operationalState(load,{...review,lines:{0:{status:'incident'},1:{status:'ok'}}},sourceSignature(load)).state,'incident');
 assert.equal(operationalState(load,null,sourceSignature(load)).state,'generated');
});
test('filtro destino combinado y sin destino',()=>{
 const start=html.indexOf('function matchesDestination('),end=html.indexOf('\nconst operationalLabels',start);
 const f=new Function(html.slice(start,end)+';return matchesDestination')();
 for(const [d,c,e] of [['CORUÑA','CORUÑA',true],['FERROL','CORUÑA',false],['FERROL','FERROL',true],['','PENDIENTE',true],['CORUÑA','PENDIENTE',false],['','TODOS',true]])assert.equal(f({destination:d},c),e);
});
test('originales y controles: sintaxis y referencias DOM estáticas',()=>{
 const script=html.slice(html.indexOf('<script type="module">')+22,html.lastIndexOf('</script>')).replace(/^import .*;$/gm,'');
 assert.doesNotThrow(()=>new Function(script));
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]).filter(x=>!x.includes("'"));
 assert.equal(new Set(ids).size,ids.length);
 for(const match of html.matchAll(/\$\('([A-Za-z][A-Za-z0-9_-]+)'\)\.addEventListener/g))assert.ok(ids.includes(match[1]),match[1]);
});
test('codec PDF: ida y vuelta y rechazo de contenido inválido',()=>{
 const start=html.indexOf('const PDF64='),end=html.indexOf('let backingUp=',start);
 const {encodePdf,decodePdf}=new Function(html.slice(start,end)+';return {encodePdf,decodePdf}')();
 for(const size of [5,6,7,70000,70001,70002]){
  const data=Uint8Array.from({length:size},(_,i)=>i%256);data.set([37,80,68,70,45]);
  assert.deepEqual(decodePdf(encodePdf(data)),data);
 }
 for(const bad of ['!!!!','bm90IHBkZg==','JVBERi1='])assert.throws(()=>decodePdf(bad));
});
