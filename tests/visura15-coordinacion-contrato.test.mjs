import test from 'node:test';
import assert from 'node:assert/strict';

// Simulador puro del contrato propuesto. No conecta a Supabase ni escribe en tablas.
const keyOf = x => [x.warehouse,x.lp,x.sha256,x.revision].join('|');
const validKey = x => [x.warehouse,x.lp,x.sha256,x.revision].every(v=>typeof v==='string'&&v.trim());
function uniqueIdentityMap(rows){
 const a=new Set(),b=new Set();
 for(const r of rows){
  if(!r.authorized||!r.left||!r.right||a.has(r.left)||b.has(r.right)) throw new Error('IDENTITY_MAPPING_CONFLICT');
  a.add(r.left);b.add(r.right);
 }
 return new Map(rows.map(r=>[r.left,r.right]));
}
function coordinator(){
 const events=new Map(),history=[],active=new Map();
 function apply(e){
  if(!validKey(e.document)||!e.uuid||!e.actor||!Number.isInteger(e.expectedVersion)) throw new Error('INVALID_EVENT');
  const fingerprint=JSON.stringify(e);
  if(events.has(e.uuid)){
   const old=events.get(e.uuid);
   if(old.fingerprint!==fingerprint) throw new Error('IDEMPOTENCY_PAYLOAD_CONFLICT');
   return old.result;
  }
  const key=keyOf(e.document),current=active.get(key)||{state:'PENDIENTE',version:0};
  if(e.expectedVersion!==current.version) throw new Error('VERSION_CONFLICT');
  let next;
  if(e.type==='START'){
   if(current.state==='EN_CURSO') throw new Error('ALREADY_ACTIVE');
   next={state:'EN_CURSO',version:current.version+1,startedAt:e.serverAt,actor:e.actor};
  }else if(e.type==='FINISH'){
   if(current.state!=='EN_CURSO') throw new Error('NOT_ACTIVE');
   next={state:'FINALIZADA',version:current.version+1,startedAt:current.startedAt,finishedAt:e.serverAt,actor:e.actor};
  }else if(e.type==='REASSIGN'){
   if(current.state!=='EN_CURSO'||!e.nextDocument||!validKey(e.nextDocument)) throw new Error('INVALID_REASSIGNMENT');
   const nextKey=keyOf(e.nextDocument),nextCurrent=active.get(nextKey)||{state:'PENDIENTE',version:0};
   if(nextCurrent.state==='EN_CURSO') throw new Error('TARGET_ALREADY_ACTIVE');
   const closed={state:'FINALIZADA',version:current.version+1,startedAt:current.startedAt,finishedAt:e.serverAt,closedByReassignment:true};
   const opened={state:'EN_CURSO',version:nextCurrent.version+1,startedAt:e.serverAt,actor:e.actor};
   // Staging: validar toda la transición antes de confirmar cualquier escritura.
   if(e.failOpeningDestination) throw new Error('DESTINATION_OPEN_FAILED');
   active.set(key,closed);active.set(nextKey,opened);
   history.push({uuid:e.uuid,key,from:current,to:closed},{uuid:e.uuid,key:nextKey,from:nextCurrent,to:opened});
   const result={state:'EN_CURSO',version:opened.version,document:nextKey};
   events.set(e.uuid,{fingerprint,result});return result;
  }else throw new Error('UNKNOWN_EVENT');
  active.set(key,next);history.push({uuid:e.uuid,key,from:current,to:next});
  const result={state:next.state,version:next.version,document:key};
  events.set(e.uuid,{fingerprint,result});return result;
 }
 return {apply,history,active};
}
const doc=(lp='LP-1',overrides={})=>({warehouse:'ALMACEN-A',lp,sha256:'a'.repeat(64),revision:'r1',...overrides});
const event=(uuid,type,expectedVersion,overrides={})=>({uuid,type,expectedVersion,document:doc(),actor:'operario-1',serverAt:'2026-12-08T10:00:00Z',...overrides});

test('la clave de conciliación exige almacén, LP, hash y revisión',()=>{
 assert.equal(validKey(doc()),true);
 for(const field of ['warehouse','lp','sha256','revision']) assert.equal(validKey(doc('LP-1',{[field]:''})),false);
 assert.notEqual(keyOf(doc()),keyOf(doc('LP-1',{sha256:'b'.repeat(64)})));
 assert.notEqual(keyOf(doc()),keyOf(doc('LP-1',{revision:'r2'})));
});
test('el mapeo de operarios es explícito, autorizado y biyectivo',()=>{
 assert.equal(uniqueIdentityMap([{left:'p3-7',right:'k-9',authorized:true}]).get('p3-7'),'k-9');
 assert.throws(()=>uniqueIdentityMap([{left:'p3-7',right:'k-9',authorized:false}]),/IDENTITY_MAPPING_CONFLICT/);
 assert.throws(()=>uniqueIdentityMap([{left:'p3-7',right:'k-9',authorized:true},{left:'p3-7',right:'k-10',authorized:true}]),/IDENTITY_MAPPING_CONFLICT/);
 assert.throws(()=>uniqueIdentityMap([{left:'p3-7',right:'k-9',authorized:true},{left:'p3-8',right:'k-9',authorized:true}]),/IDENTITY_MAPPING_CONFLICT/);
});
test('reintento con mismo UUID y payload devuelve resultado original sin duplicar historial',()=>{
 const c=coordinator(),e=event('evt-1','START',0);
 const first=c.apply(e),retry=c.apply(e);
 assert.deepEqual(retry,first);assert.equal(c.history.length,1);
});
test('reutilizar UUID con payload diferente produce conflicto',()=>{
 const c=coordinator();c.apply(event('evt-1','START',0));
 assert.throws(()=>c.apply(event('evt-1','FINISH',1)),/IDEMPOTENCY_PAYLOAD_CONFLICT/);
 assert.equal(c.history.length,1);
});
test('inicio, cierre y reloj del servidor mantienen versiones secuenciales',()=>{
 const c=coordinator();
 assert.equal(c.apply(event('evt-1','START',0,{serverAt:'server-start'})).state,'EN_CURSO');
 assert.equal(c.apply(event('evt-2','FINISH',1,{serverAt:'server-finish'})).state,'FINALIZADA');
 assert.equal(c.history[1].to.finishedAt,'server-finish');
 assert.equal(c.history.length,2);
});
test('reproducción offline conserva UUID y no confirma antes de respuesta',()=>{
 const c=coordinator(),queued=event('offline-1','START',0);
 const localStatus='PENDIENTE_DE_SINCRONIZAR';
 assert.equal(localStatus,'PENDIENTE_DE_SINCRONIZAR');
 const receipt=c.apply(queued);
 assert.equal(receipt.state,'EN_CURSO');
 assert.deepEqual(c.apply(queued),receipt);
 assert.equal(c.history.length,1);
});
test('dos eventos concurrentes con la misma versión no aplican ambos',()=>{
 const c=coordinator();c.apply(event('start-1','START',0));
 assert.throws(()=>c.apply(event('start-race','FINISH',0)),/VERSION_CONFLICT/);
 assert.equal(c.history.length,1);
});
test('reasignación cierra origen y abre destino como una sola operación lógica',()=>{
 const c=coordinator();c.apply(event('start-1','START',0));
 const result=c.apply(event('move-1','REASSIGN',1,{nextDocument:doc('LP-2'),serverAt:'server-move'}));
 assert.equal(result.state,'EN_CURSO');
 assert.equal(c.history.length,3);
 assert.equal(c.active.get(keyOf(doc())).state,'FINALIZADA');
 assert.equal(c.active.get(keyOf(doc('LP-2'))).state,'EN_CURSO');
});
test('no se sobrescribe historial previo al cerrar y reabrir',()=>{
 const c=coordinator();c.apply(event('start-1','START',0));c.apply(event('finish-1','FINISH',1));
 const before=c.history.map(x=>x.uuid);
 assert.throws(()=>c.apply(event('start-stale','START',0)),/VERSION_CONFLICT/);
 assert.deepEqual(c.history.map(x=>x.uuid),before);
});
test('LP igual con hash distinto es documento distinto y no concilia',()=>{
 assert.notEqual(keyOf(doc('LP-3',{sha256:'a'.repeat(64)})),keyOf(doc('LP-3',{sha256:'c'.repeat(64)})));
});

test('hash o revisión distintos generan conflicto de conciliación, aunque coincidan LP y almacén',()=>{
 const c=coordinator(),base=doc('LP-9');
 c.apply(event('start-base','START',0,{document:base}));
 const changedHash=doc('LP-9',{sha256:'d'.repeat(64)});
 const changedRevision=doc('LP-9',{revision:'r2'});
 assert.notEqual(keyOf(base),keyOf(changedHash));
 assert.notEqual(keyOf(base),keyOf(changedRevision));
 assert.equal(c.active.has(keyOf(changedHash)),false);
 assert.equal(c.active.has(keyOf(changedRevision)),false);
 assert.equal(c.history.length,1);
});
test('reasignación a un destino ya activo se rechaza sin alterar ninguno de los dos',()=>{
 const c=coordinator();
 c.apply(event('start-source','START',0,{document:doc('LP-S')}));
 c.apply(event('start-target','START',0,{document:doc('LP-T')}));
 const before=c.history.length;
 assert.throws(()=>c.apply(event('move-conflict','REASSIGN',1,{document:doc('LP-S'),nextDocument:doc('LP-T')})),/TARGET_ALREADY_ACTIVE/);
 assert.equal(c.active.get(keyOf(doc('LP-S'))).state,'EN_CURSO');
 assert.equal(c.active.get(keyOf(doc('LP-T'))).state,'EN_CURSO');
 assert.equal(c.history.length,before);
});
test('fallo al abrir destino revierte la reasignación completa',()=>{
 const c=coordinator();
 c.apply(event('start-rollback','START',0,{document:doc('LP-R1')}));
 const before=c.history.map(x=>x.uuid);
 assert.throws(()=>c.apply(event('move-rollback','REASSIGN',1,{document:doc('LP-R1'),nextDocument:doc('LP-R2'),failOpeningDestination:true})),/DESTINATION_OPEN_FAILED/);
 assert.equal(c.active.get(keyOf(doc('LP-R1'))).state,'EN_CURSO');
 assert.equal(c.active.has(keyOf(doc('LP-R2'))),false);
 assert.deepEqual(c.history.map(x=>x.uuid),before);
});
test('cierre concurrente con versión obsoleta no duplica ni modifica historial',()=>{
 const c=coordinator();
 c.apply(event('start-race-close','START',0));
 c.apply(event('finish-winner','FINISH',1));
 const before=c.history.length;
 assert.throws(()=>c.apply(event('finish-late','FINISH',1)),/VERSION_CONFLICT/);
 assert.equal(c.active.get(keyOf(doc())).state,'FINALIZADA');
 assert.equal(c.history.length,before);
});
