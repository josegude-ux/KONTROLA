import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {crearCoordinadorRetornoLab,comprobarContratoVinculoSoloLectura} from '../src/retorno-multiusuario-lab.mjs';
import {validarContratoOrigenDestinoLab,validarGrupoMixtoLab} from '../src/retorno-contrato-origen-destino-lab.mjs';
import {loads,actors} from '../lab/retorno-fixtures.mjs';
const cmd=(kind,actorId,load,{warehouse='COR_01_COR',destination='CORUNA',...rest}={})=>({kind,actorId,warehouse,
 sourceWarehouse:warehouse,deliveryDestination:destination,loadId:load,actionId:`QA-${kind}-${actorId}-${load}-${warehouse}`, ...rest});
async function lab(t,{fixtures=loads,users=actors}={}){const folder=await mkdtemp(join(tmpdir(),'visura-dual-lab-'));t.after(()=>rm(folder,{recursive:true,force:true}));return crearCoordinadorRetornoLab({fixtures,actors:users,folder});}

test('N01 CORUNA y FERROL son destinos independientes de origen técnico',()=>{
 const cor=validarContratoOrigenDestinoLab(loads[0]);
 const fer=validarContratoOrigenDestinoLab(loads[1]);
 assert.equal(cor.sourceWarehouse,'COR_01_COR');assert.equal(cor.deliveryDestination,'CORUNA');
 assert.equal(fer.sourceWarehouse,'COR_01_COR');assert.equal(fer.deliveryDestination,'FERROL');
 assert.equal(cor.preparationAuthorized,false);assert.equal(fer.preparationAuthorized,false);
});
test('N02 COR_02_FER rechazado como origen; NO convierte a COR_02_NAR',()=>{
 assert.throws(()=>validarContratoOrigenDestinoLab({...loads[1],warehouse:'COR_02_FER',sourceWarehouse:'COR_02_FER'}),/origen técnico no acreditado/);
 assert.throws(()=>validarContratoOrigenDestinoLab({...loads[1],warehouse:'COR_02_FER'}),/sin conversión/);
 assert.throws(()=>validarContratoOrigenDestinoLab({...loads[1],sourceWarehouse:undefined}),/origen técnico no acreditado/);
});
test('N03 prefijo F identifica solo destino; no habilita preparación COR2',()=>{
 assert.equal(validarContratoOrigenDestinoLab(loads[3]).sourceWarehouse,'COR_02_NAR');
 assert.equal(validarContratoOrigenDestinoLab(loads[3]).preparationAuthorized,false);
 assert.throws(()=>validarContratoOrigenDestinoLab({...loads[1],deliveryDestination:'CORUNA'}),/Prefijo F/);
 assert.throws(()=>validarContratoOrigenDestinoLab({...loads[1],preparationAuthorized:true}),/no autoriza preparar/);
});
test('N04 original mixto exige dos orígenes expresos, sin consolidarlos',()=>{
 assert.equal(validarGrupoMixtoLab(loads),true);
 assert.throws(()=>validarGrupoMixtoLab(loads.filter(x=>x.warehouse!=='COR_02_NAR')),/incompleto/);
 assert.throws(()=>validarGrupoMixtoLab(loads.map(x=>x.warehouse==='COR_02_NAR'?{...x,deliveryDestination:'CORUNA',sourceFileName:'C19712.pdf'}:x)),/destinos incoherentes/);
});
test('N05 usuario Coruña no puede leer devolución destino FERROL en mismo origen',async t=>{
 const svc=await lab(t);
 const a=await svc.report({actorId:'recepcion-cor',warehouse:'COR_01_COR'});
 assert.deepEqual(a.rows.map(x=>x.carga),['LAB-COR-001']);assert.equal(a.totals.total,1);
 assert.ok(!JSON.stringify(a).includes('LAB-FER-002'));
 await assert.rejects(svc.snapshot({actorId:'recepcion-cor',warehouse:'COR_01_COR',loadId:'LAB-FER-002'}),/Destino de reparto no autorizado/);
});
test('N06 Ferrol con origen COR1 no obtiene acceso implícito a COR2_NAR',async t=>{
 const svc=await lab(t);
 const a=await svc.report({actorId:'recepcion-fer',warehouse:'COR_01_COR'});
 assert.deepEqual(a.rows.map(x=>x.carga).sort(),['LAB-FER-002','LAB-MIX-003']);
 assert.ok(a.rows.every(x=>x.sourceWarehouse==='COR_01_COR'&&x.deliveryDestination==='FERROL'));
 await assert.rejects(svc.report({actorId:'recepcion-fer',warehouse:'COR_02_NAR'}),/Almacén no autorizado/);
});
test('N07 actor COR2_NAR ve sólo su porción de documento mixto, sin preparación',async t=>{
 const svc=await lab(t);
 const r=await svc.report({actorId:'recepcion-nar',warehouse:'COR_02_NAR'});
 assert.deepEqual(r.rows.map(x=>x.carga),['LAB-MIX-003']);
 const s=await svc.snapshot({actorId:'recepcion-nar',warehouse:'COR_02_NAR',loadId:'LAB-MIX-003'});
 assert.equal(s.load.originalEvidence.documentId,'HOJA-LAB-MIX-NAR');assert.equal(s.load.deliveryDestination,'FERROL');
 await assert.rejects(svc.snapshot({actorId:'recepcion-nar',warehouse:'COR_01_COR',loadId:'LAB-MIX-003'}),/Almacén no autorizado/);
});
test('N08 dos porciones mixtas tienen fichas distintas y escrituras aisladas',async t=>{
 const svc=await lab(t);
 const a=await svc.operate(cmd('OPEN','recepcion-fer','LAB-MIX-003',{destination:'FERROL'}));
 const b=await svc.operate(cmd('OPEN','recepcion-nar','LAB-MIX-003',{warehouse:'COR_02_NAR',destination:'FERROL'}));
 assert.notEqual(a.recordId,b.recordId);assert.match(a.recordId,/COR_01_COR/);assert.match(b.recordId,/COR_02_NAR/);
 const r1=await svc.snapshot({actorId:'administracion',warehouse:'COR_01_COR',loadId:'LAB-MIX-003'});
 const r2=await svc.snapshot({actorId:'administracion',warehouse:'COR_02_NAR',loadId:'LAB-MIX-003'});
 assert.notEqual(r1.record.recordId,r2.record.recordId);
});
test('N09 comando que omite/confunde origen o destino se rechaza sin mutación',async t=>{
 const svc=await lab(t);
 const original=cmd('OPEN','recepcion-fer','LAB-FER-002',{destination:'FERROL'});
 await assert.rejects(svc.operate({...original,sourceWarehouse:undefined}),/Comando sin origen\/destino/);
 await assert.rejects(svc.operate({...original,deliveryDestination:'CORUNA'}),/Comando sin origen\/destino/);
 await assert.rejects(svc.operate({...original,warehouse:'COR_02_FER',sourceWarehouse:'COR_02_FER'}),/Identificador de operación/);
 const r=await svc.report({actorId:'administracion',warehouse:'COR_01_COR'});assert.equal(r.totals.cerradas,0);
 const ok=await svc.operate(original);assert.equal(ok.status,'DRAFT');
});
test('N10 informe y CSV no revelan cargas de otro origen/destino',async t=>{
 const svc=await lab(t);
 const csv=await svc.exportCsv({actorId:'recepcion-cor',warehouse:'COR_01_COR'});
 assert.match(csv,/deliveryDestination/);assert.match(csv,/LAB-COR-001/);
 assert.doesNotMatch(csv,/LAB-FER-002|LAB-MIX-003|COR_02_NAR/);
});
test('N11 auditoría restringida por origen y destino, incluso dentro de COR1',async t=>{
 const users={...actors,'auditor-cor':{active:true,warehouses:['COR_01_COR'],deliveryDestinations:['CORUNA'],permissions:['RETURN_AUDIT','RETURN_READ']}};
 const svc=await lab(t,{users});
 await svc.operate(cmd('OPEN','recepcion-cor','LAB-COR-001'));
 await svc.operate(cmd('OPEN','recepcion-fer','LAB-FER-002',{destination:'FERROL'}));
 const result=await svc.readAudit({actorId:'auditor-cor',warehouse:'COR_01_COR'});
 assert.equal(result.length,1);assert.equal(result[0].loadId,'LAB-COR-001');
});
test('N12 contrato de enlace empresarial exige fuente, origen y destino SIN resolver almacén',()=>{
 assert.throws(()=>comprobarContratoVinculoSoloLectura({origin:'AUTHORIZED_READ_ONLY_P3',warehouse:'COR_02_FER',sourceWarehouse:'COR_02_FER',deliveryDestination:'FERROL',loadId:'LP26-19711',originalSha256:'a'.repeat(64),verified:true,status:'publicada',originalLines:[{lineId:'1'}]}),/origen técnico no acreditado/);
 const c=comprobarContratoVinculoSoloLectura({origin:'AUTHORIZED_READ_ONLY_P3',warehouse:'COR_01_COR',sourceWarehouse:'COR_01_COR',deliveryDestination:'FERROL',loadId:'LP26-19711',originalSha256:'a'.repeat(64),verified:true,status:'publicada',originalLines:[{lineId:'1'}]});
 assert.equal(c.deliveryDestination,'FERROL');assert.equal(c.sourceWarehouse,'COR_01_COR');assert.equal(c.allowedOperations,'NONE_WITHOUT_SEPARATE_AUTHORIZATION');
});
test('N13 propuesta SQL deja RLS inerte y exige pertenencia a origen Y destino',()=>{
 const s=readFileSync(new URL('../sql-no-ejecutar/VISURA_15_16_RETORNO_R1L7_RLS_PROPUESTA_NO_EJECUTAR.sql',import.meta.url),'utf8');
 assert.match(s,/warehouse IN \('COR_01_COR','COR_02_NAR'\)/);
 assert.match(s,/delivery_destination IN \('CORUNA','FERROL'\)/);
 assert.match(s,/m\.delivery_destination=return_cases\.delivery_destination/);
 assert.match(s,/m\.delivery_destination=return_incidents\.delivery_destination/);
 assert.doesNotMatch(s,/CHECK\(warehouse IN \('COR_01_COR','COR_02_FER'\)\)/);
 assert.doesNotMatch(s,/GRANT INSERT|GRANT UPDATE|GRANT DELETE/);
});
