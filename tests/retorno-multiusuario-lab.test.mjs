import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {crearCoordinadorRetornoLab,comprobarContratoVinculoSoloLectura} from '../src/retorno-multiusuario-lab.mjs';
const fixtures=[
 {warehouse:'COR_01_COR',sourceWarehouse:'COR_01_COR',deliveryDestination:'CORUNA',loadId:'LAB-COR-001',fechaCarga:'2026-12-01',fechaRecepcionAcreditada:null,originalEvidence:{kind:'LAB_SYNTHETIC_SHEET',documentId:'FICT-001'},originalLines:[{lineId:'1',sku:'SKU-A',quantity:'10',unit:'CAJA'},{lineId:'2',sku:'SKU-B',quantity:'5',unit:'UD'}]},
 {warehouse:'COR_02_NAR',sourceWarehouse:'COR_02_NAR',deliveryDestination:'FERROL',loadId:'LAB-FER-002',fechaCarga:'2026-12-01',fechaRecepcionAcreditada:null,originalEvidence:{kind:'LAB_SYNTHETIC_SHEET',documentId:'FICT-002'},originalLines:[{lineId:'1',sku:'SKU-F',quantity:'8',unit:'CAJA'}]}
];
const actors={
 op:{active:true,warehouses:['COR_01_COR'],deliveryDestinations:['CORUNA'],permissions:['RETURN_READ','RETURN_OPEN','RETURN_INCIDENT_ADD','RETURN_CLOSE']},
 fer:{active:true,warehouses:['COR_02_NAR'],deliveryDestinations:['FERROL'],permissions:['RETURN_READ','RETURN_OPEN','RETURN_INCIDENT_ADD','RETURN_CLOSE']},
 admin:{active:true,warehouses:['COR_01_COR','COR_02_NAR'],deliveryDestinations:['CORUNA','FERROL'],permissions:['RETURN_READ','RETURN_AUDIT','RETURN_ADMIN_RESOLVE']},
 reader:{active:true,warehouses:['COR_01_COR'],deliveryDestinations:['CORUNA'],permissions:['RETURN_READ']},
 off:{active:false,warehouses:['COR_01_COR'],deliveryDestinations:['CORUNA'],permissions:['RETURN_READ','RETURN_OPEN']}
};
let clockN=0;const clock=()=>`2026-12-03T11:00:${String(clockN++%60).padStart(2,'0')}Z`;
async function lab(t){
 const folder=await mkdtemp(join(tmpdir(),'visura-lab-return-'));
 t.after(async()=>rm(folder,{recursive:true,force:true}));
 return {folder,engine:crearCoordinadorRetornoLab({fixtures,actors,folder,clock})};
}
const cmd=(kind,actionId,extras={})=>({kind,actorId:'op',warehouse:'COR_01_COR',sourceWarehouse:'COR_01_COR',deliveryDestination:'CORUNA',loadId:'LAB-COR-001',actionId,...extras});
const incident=(kind='WRONG_REFERENCE')=>({kind,originalLineId:'1',reportedActualSku:'SKU-Z',reportedActualQuantity:'8',reportedActualUnit:'CAJA',note:'Ficticio'});
const resolve=(id='a-resolve')=>({kind:'ADMIN_RESOLVE',actorId:'admin',warehouse:'COR_01_COR',sourceWarehouse:'COR_01_COR',deliveryDestination:'CORUNA',loadId:'LAB-COR-001',actionId:id,incidentId:'a-wrong',decision:'RESOLVED',note:'Conforme al acta ficticia'});
async function closedWithIncident(engine){await engine.operate(cmd('OPEN','a-open'));await engine.operate(cmd('INCIDENT','a-wrong',{incident:incident()}));await engine.operate(cmd('CLOSE','a-close'));}
test('01 abrir recepción física reutilizada R1/L4 y original intocable',async t=>{
 const {engine}=await lab(t);const opened=await engine.operate(cmd('OPEN','a-open'));assert.equal(opened.status,'DRAFT');
 const snap=await engine.snapshot({actorId:'op',warehouse:'COR_01_COR',loadId:'LAB-COR-001'});
 assert.equal(snap.record.originalLines[0].sku,'SKU-A');assert.equal(snap.pendingAdministrative,0);
 assert.equal(snap.load.originalEvidence.documentId,'FICT-001');
});
test('02 cinco clases de incidencias permitidas por dominio R1 + no duplicar',async t=>{
 const {engine}=await lab(t);await engine.operate(cmd('OPEN','open'));
 const cases=[
 {kind:'WRONG_REFERENCE',originalLineId:'1',reportedActualSku:'SKU-Z',reportedActualQuantity:'9',reportedActualUnit:'CAJA'},
 {kind:'QUANTITY_DIFFERENCE',originalLineId:'2',reportedActualQuantity:'3'},
 {kind:'UNLISTED',reportedActualSku:'SKU-NEW',reportedActualQuantity:'1',reportedActualUnit:'CAJA'},
 {kind:'MISSING',originalLineId:'1',reportedActualQuantity:'0'},
 {kind:'OTHER',originalLineId:'2',reportedActualQuantity:'5',note:'Entrega dañada'}
 ];
 for(let i=0;i<cases.length;i++)await engine.operate(cmd('INCIDENT','case-'+i,{incident:cases[i]}));
 let s=await engine.snapshot({actorId:'op',warehouse:'COR_01_COR',loadId:'LAB-COR-001'});
 assert.deepEqual(s.record.incidents.map(x=>x.kind),cases.map(x=>x.kind));
 assert.equal(s.record.incidents.length,5);
 await assert.rejects(engine.operate(cmd('INCIDENT','case-0',{incident:{...cases[0],note:'DIFERENTE'}})),/CONFLICTO_IDEMPOTENCIA/);
});
test('03 cierre físico SIN resolución administrativa automática',async t=>{
 const {engine}=await lab(t);await closedWithIncident(engine);
 const s=await engine.snapshot({actorId:'admin',warehouse:'COR_01_COR',loadId:'LAB-COR-001'});
 assert.equal(s.record.status,'CLOSED_OPERATIONAL');assert.equal(s.pendingAdministrative,1);assert.equal(s.record.incidents[0].resolution,'OPEN');
 assert.equal(s.record.stockCheckCandidates[0].state,'PENDING_BRIDGE');
});
test('04 ADMIN_RESOLVE exige permiso, cierre y actor independiente',async t=>{
 const {engine}=await lab(t);
 await assert.rejects(engine.operate(resolve()),/recepción física debe cerrarse/);
 await closedWithIncident(engine);
 await assert.rejects(engine.operate({...resolve(),actorId:'op',actionId:'op-resolve'}),/Permiso LAB/);
 const result=await engine.operate(resolve());assert.equal(result.decision,'RESOLVED');
 const s=await engine.snapshot({actorId:'admin',warehouse:'COR_01_COR',loadId:'LAB-COR-001'});
 assert.equal(s.pendingAdministrative,0);assert.equal(s.record.incidents[0].resolution,'OPEN');
 assert.equal(s.resolutions.length,1);
 await assert.rejects(engine.operate({...resolve(),actionId:'second'}),/ya resuelta/);
});
test('05 almacenes y roles aislados, usuario desactivado sin acceso',async t=>{
 const {engine}=await lab(t);
 await assert.rejects(engine.operate(cmd('OPEN','blocked',{actorId:'fer'})),/Almacén no autorizado/);
 await assert.rejects(engine.operate(cmd('OPEN','blocked2',{actorId:'reader'})),/Permiso LAB/);
 await assert.rejects(engine.operate(cmd('OPEN','blocked3',{actorId:'off'})),/Identidad sintética/);
 await assert.rejects(engine.snapshot({actorId:'op',warehouse:'COR_02_NAR',loadId:'LAB-FER-002'}),/Almacén no autorizado/);
 const f=await engine.operate({kind:'OPEN',actorId:'fer',warehouse:'COR_02_NAR',sourceWarehouse:'COR_02_NAR',deliveryDestination:'FERROL',loadId:'LAB-FER-002',actionId:'fer-open'});
 assert.equal(f.warehouse,'COR_02_NAR');
});
test('06 idempotencia exacta: replay no añade eventos; versión diferente bloqueada',async t=>{
 const {engine}=await lab(t);const first=await engine.operate(cmd('OPEN','one'));
 const replay=await engine.operate(cmd('OPEN','one'));assert.deepEqual(first,replay);
 const aud=await engine.readAudit({actorId:'admin',warehouse:'COR_01_COR'});assert.equal(aud.length,1);
 await assert.rejects(engine.operate(cmd('CLOSE','one',{noIncidentsConfirmed:true})),/CONFLICTO_IDEMPOTENCIA/);
});
test('07 clientes simultáneos contra mismo archivo: único cierre, sin pérdida',async t=>{
 const {folder,engine}=await lab(t);
 const second=crearCoordinadorRetornoLab({fixtures,actors,folder,clock});
 const [a,b]=await Promise.allSettled([engine.operate(cmd('OPEN','race-A')),second.operate(cmd('OPEN','race-B'))]);
 assert.equal([a,b].filter(x=>x.status==='fulfilled').length,1);
 assert.equal([a,b].filter(x=>x.status==='rejected').length,1);
 const s=await engine.snapshot({actorId:'admin',warehouse:'COR_01_COR',loadId:'LAB-COR-001'});
 assert.equal(s.record.history.filter(e=>e.type==='RETURN_DRAFT_CREATED').length,1);
 assert.equal((await engine.readAudit({actorId:'admin',warehouse:'COR_01_COR'})).length,1);
});
test('08 dos instancias, dos actores, cambios consecutivos visibles entre clientes',async t=>{
 const {folder,engine}=await lab(t);let other=crearCoordinadorRetornoLab({fixtures,actors,folder,clock});
 await engine.operate(cmd('OPEN','open'));
 await other.operate(cmd('INCIDENT','issue',{incident:incident('WRONG_REFERENCE')}));
 let snap=await engine.snapshot({actorId:'admin',warehouse:'COR_01_COR',loadId:'LAB-COR-001'});
 assert.equal(snap.record.incidents.length,1);
 await engine.operate(cmd('CLOSE','close'));
 await other.operate({...resolve('resolution'),incidentId:'issue'});
 snap=await engine.snapshot({actorId:'admin',warehouse:'COR_01_COR',loadId:'LAB-COR-001'});assert.equal(snap.pendingAdministrative,0);
});
test('09 informe R1/L5 reutilizado, pendientes adm independientes + CSV',async t=>{
 const {engine}=await lab(t);await closedWithIncident(engine);
 let r=await engine.report({actorId:'admin',warehouse:'COR_01_COR'});
 assert.equal(r.totals.adminPending,1);assert.equal(r.totals.adminResolved,0);
 await engine.operate(resolve());r=await engine.report({actorId:'admin',warehouse:'COR_01_COR'});
 assert.equal(r.totals.adminPending,0);assert.equal(r.totals.adminResolved,1);
 let c=await engine.exportCsv({actorId:'admin',warehouse:'COR_01_COR'});
 assert.match(c,/pendientesAdministrativos/);assert.match(c,/LAB-COR-001/);
 assert.doesNotMatch(c,/LAB-FER-002/);
});
test('10 expediente R1/L6 con SHA256, original e historial',async t=>{
 const {engine}=await lab(t);await closedWithIncident(engine);await engine.operate(resolve());
 let e=await engine.exportCase({actorId:'admin',warehouse:'COR_01_COR',loadId:'LAB-COR-001'});
 assert.equal(e.original.contenido.recepcion.status,'CLOSED_OPERATIONAL');
 assert.equal(e.original.contenido.carga.originalEvidenceId,'FICT-001');
 assert.equal(e.administrative.length,1);assert.match(e.sha256,/^[a-f0-9]{64}$/);
 const {sha256,...payload}=e;assert.equal(createHash('sha256').update(JSON.stringify(payload)).digest('hex'),sha256);
});
test('11 archivo alterado detectado por cadena de auditoría, sin reprocesar',async t=>{
 const {folder,engine}=await lab(t);await engine.operate(cmd('OPEN','original'));
 let path=join(folder,'recepcion-solo-ficticia.json'),raw=await readFile(path,'utf8');
 const d=JSON.parse(raw);d.audit[0].actorId='INTRUSO';await writeFile(path,JSON.stringify(d));
 await assert.rejects(engine.snapshot({actorId:'admin',warehouse:'COR_01_COR',loadId:'LAB-COR-001'}),/Cadena de auditoría|Estado LAB adulterado/);
});
test('12 catálogo cambiado rechaza lectura de estado existente',async t=>{
 const {folder,engine}=await lab(t);await engine.operate(cmd('OPEN','original'));
 const changed=structuredClone(fixtures);changed[0].originalLines[0].quantity='999';
 const other=crearCoordinadorRetornoLab({fixtures:changed,actors,folder,clock});
 await assert.rejects(other.snapshot({actorId:'admin',warehouse:'COR_01_COR',loadId:'LAB-COR-001'}),/catálogo cambiado/);
});
test('13 contrato de carga real es solo un vínculo, sin importación ni escritura',()=>{
 let c=comprobarContratoVinculoSoloLectura({origin:'AUTHORIZED_READ_ONLY_P3',warehouse:'COR_01_COR',sourceWarehouse:'COR_01_COR',deliveryDestination:'CORUNA',loadId:'LP26-123456',originalSha256:'a'.repeat(64),verified:true,status:'publicada',originalLines:[{lineId:'1'}]});
 assert.equal(c.allowedOperations,'NONE_WITHOUT_SEPARATE_AUTHORIZATION');
 assert.throws(()=>comprobarContratoVinculoSoloLectura({...c,origin:'OTHER',verified:true,status:'publicada',originalLines:[{lineId:'1'}]}),/Origen/);
 assert.throws(()=>comprobarContratoVinculoSoloLectura({origin:'AUTHORIZED_READ_ONLY_P3',warehouse:'COR_02_NAR',sourceWarehouse:'COR_02_NAR',deliveryDestination:'FERROL',loadId:'LAB-COR-001',originalSha256:'a'.repeat(64),verified:true,status:'publicada',originalLines:[{lineId:'1'}]}),/Carga/);
});
test('14 informe no permite lectura de FERROL por usuario CORUÑA',async t=>{
 const {engine}=await lab(t);
 await assert.rejects(engine.report({actorId:'op',warehouse:'COR_02_NAR'}),/Almacén no autorizado/);
 const r=await engine.report({actorId:'fer',warehouse:'COR_02_NAR'});
 assert.deepEqual(r.rows.map(x=>x.carga),['LAB-FER-002']);
});
test('15 evitar cierre sin incidencias confirmado expresamente',async t=>{
 const {engine}=await lab(t);await engine.operate(cmd('OPEN','start'));
 await assert.rejects(engine.operate(cmd('CLOSE','no-confirm')),/SIN INCIDENCIAS/);
 const r=await engine.operate(cmd('CLOSE','with-confirm',{noIncidentsConfirmed:true}));assert.equal(r.incidentStatus,'NONE');
});
test('16 evidencia de autorización no procede de la interfaz',async t=>{
 const {engine}=await lab(t);await engine.operate(cmd('OPEN','open'));
 await assert.rejects(engine.readAudit({actorId:'reader',warehouse:'COR_01_COR'}),/Permiso LAB RETURN_AUDIT/);
 await assert.rejects(engine.operate(cmd('INCIDENT','wrong-warehouse',{warehouse:'COR_02_NAR'})),/Carga LAB|Almacén no autorizado/);
});
test('17 modificación furtiva del estado administrativo se rechaza, aunque auditoría siga íntegra',async t=>{
 const {folder,engine}=await lab(t);await closedWithIncident(engine);await engine.operate(resolve());
 const path=join(folder,'recepcion-solo-ficticia.json'),raw=JSON.parse(await readFile(path,'utf8'));
 raw.administrative.resolutions['COR_01_COR|LAB-COR-001|a-wrong'].decision='REJECTED';
 await writeFile(path,JSON.stringify(raw));
 await assert.rejects(engine.snapshot({actorId:'admin',warehouse:'COR_01_COR',loadId:'LAB-COR-001'}),/Estado LAB adulterado/);
});
