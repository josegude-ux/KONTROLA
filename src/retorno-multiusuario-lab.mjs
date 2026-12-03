/** VISURA 15/16 · extensión LAB R1/L4-L6 · SIN RED y SIN DATOS REALES.
 * Solo escritorio Node, carpeta efímera. Reutiliza contratos de recepción R1/L4,
 * informe R1/L5 y expediente R1/L6 SIN modificar los originales.
 * Esta persistencia simulada no equivale a Supabase/RLS empresarial.
 */
import {createHash, randomUUID} from 'node:crypto';
import {mkdir,readFile,open,rename,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createRecepcionLabService,memoryLabStorage} from './cierre-recepcion-lab-service.mjs';
import {crearInformeRecepcionLab} from './cierre-recepcion-informe-lab.mjs';
import {crearExpedienteRecepcionLab} from './cierre-recepcion-expediente-lab.mjs';
import {ORIGENES_TECNICOS,validarContratoOrigenDestinoLab,validarPermisoDestinoLab,validarGrupoMixtoLab} from './retorno-contrato-origen-destino-lab.mjs';
const fail=s=>{throw Error(s)};
const check=(condition,msg)=>{if(!condition)fail(msg)};
const clone=x=>structuredClone(x);
const hash=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const ident=x=>typeof x==='string'&&/^[a-zA-Z0-9_:\-]{1,120}$/.test(x);
const text=x=>typeof x==='string'&&x.trim().length>0;
// warehouse = ORIGEN técnico en contrato heredado R1/L4; el DESTINO es siempre independiente.
const warehouseAllowed=new Set(ORIGENES_TECNICOS);
// Cambio incompatible de contrato: rechazar checkpoint anterior, NO migrarlo.
const schema='visura.prepara.retorno.multiusuario.lab.v2-origen-destino';
const now=()=>new Date().toISOString();
const stable=x=>JSON.stringify(x);
const csvCell=v=>{let s=String(v??'');if(/^[\s\u200B-\u200D]*[=+\-@]/u.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
const delay=t=>new Promise(r=>setTimeout(r,t));
function validateFixtures(fixtures){
  check(Array.isArray(fixtures)&&fixtures.length>0,'Catálogo sintético LAB requerido');
  const seen=new Set();
  for(const f of fixtures){
    check(ident(f.loadId)&&warehouseAllowed.has(f.warehouse)&&f.loadId.startsWith('LAB-'),'Sólo cargas ficticias LAB autorizadas');
    validarContratoOrigenDestinoLab(f);
    const k=`${f.warehouse}|${f.loadId}`;check(!seen.has(k),'Carga LAB duplicada');seen.add(k);
    check(f.originalEvidence?.kind==='LAB_SYNTHETIC_SHEET'&&text(f.originalEvidence.documentId),'Hoja original sintética obligatoria');
    check(Array.isArray(f.originalLines)&&f.originalLines.length>0,'Original sintético incompleto');
    check(new Set(f.originalLines.map(l=>l.lineId)).size===f.originalLines.length,'Líneas originales duplicadas');
    check(f.originalLines.every(l=>[l.lineId,l.sku,l.unit].every(text)&&text(String(l.quantity))),'Líneas originales sin contrato');
  }
  validarGrupoMixtoLab(fixtures);
}
function calculateStateHash(s){
  const {stateHash,...protectedFields}=s;
  return hash(protectedFields);
}
function validateState(s,fixtureHash){
  check(s?.stateHash===calculateStateHash(s),'Estado LAB adulterado: huella de contenido incompatible');
  check(s?.schema===schema&&s.fixtureHash===fixtureHash,'Checkpoint LAB corrupto o catálogo cambiado');
  check(s?.core?.records&&s.core?.commands&&s?.administrative?.resolutions&&s?.operations&&Array.isArray(s.audit),'Estado de recepción incompleto');
  let previous='0'.repeat(64), last=0;
  for(const event of s.audit){
    const {digest,...fields}=event;
    check(fields.sequence===last+1&&fields.previous===previous&&digest===hash(fields),'Cadena de auditoría LAB alterada');
    previous=digest;last=fields.sequence;
  }
  check(Object.keys(s.operations).length===s.audit.length,'Operaciones sin auditoría / duplicidad de eventos');
}
const newState=fixtureHash=>{
 const state={schema,fixtureHash,core:{records:{},commands:{}},administrative:{resolutions:{}},operations:{},audit:[]};
 state.stateHash=calculateStateHash(state);return state;
};
function validateActor(actors,actorId,warehouse,permission,destination=null){
  const a=actors[actorId];
  check(a?.active===true&&Array.isArray(a.warehouses)&&Array.isArray(a.permissions),'Identidad sintética LAB no autorizada');
  check(a.warehouses.includes(warehouse)&&warehouseAllowed.has(warehouse),'Almacén no autorizado');
  check(a.permissions.includes(permission),`Permiso LAB ${permission} requerido`);
  if(destination!==null)validarPermisoDestinoLab(a,destination);
}
export function crearCoordinadorRetornoLab({fixtures,actors,folder,clock=now}){
  validateFixtures(fixtures);
  check(actors&&typeof actors==='object'&&typeof folder==='string'&&folder.trim(),'Configuración LAB inválida');
  // El consumidor debe pasar una carpeta desechable local; nunca usar carpeta empresarial.
  const directory=resolve(folder),db=join(directory,'recepcion-solo-ficticia.json'),lock=join(directory,'.lock');
  const fixtureHash=hash(fixtures);
  const catalog=new Map(fixtures.map(x=>[`${x.warehouse}|${x.loadId}`,clone(x)]));
  const withLock=async fn=>{
    await mkdir(directory,{recursive:true,mode:0o700});
    let acquired=false;
    for(let i=0;i<200;i++){
      try{await mkdir(lock,{mode:0o700});acquired=true;break;}
      catch(e){if(e.code!=='EEXIST')throw e;await delay(15);}
    }
    check(acquired,'LAB_LOCK_TIMEOUT: otro cliente mantiene el bloqueo');
    try{
      let s;
      try{s=JSON.parse(await readFile(db,'utf8'));}
      catch(e){if(e.code!=='ENOENT')throw e;s=newState(fixtureHash);}
      validateState(s,fixtureHash);
      // El servicio original R1/L4 se reinicia por transacción: no hay memoria obsoleta.
      const memory=memoryLabStorage(s.core);
      const core=createRecepcionLabService({fixtures,actors,storage:memory,clock});
      const result=await fn(s,core,memory);
      return result;
    }finally{await rm(lock,{recursive:true,force:true});}
  };
  const save=async state=>{
    const file=join(directory,`.retorno-${randomUUID()}.tmp`);
    const handle=await open(file,'wx',0o600);
    try{await handle.writeFile(JSON.stringify(state)+'\n');await handle.sync();}
    finally{await handle.close();}
    try{await rename(file,db);}catch(e){await rm(file,{force:true});throw e;}
  };
  const operate=async command=>withLock(async(s,core,memory)=>{
    check(command&&typeof command==='object'&&!Array.isArray(command),'Comando LAB inválido');
    const {kind,actorId,warehouse,loadId,actionId}=command;
    check(['OPEN','INCIDENT','CLOSE','ADMIN_RESOLVE'].includes(kind),'Tipo de operación LAB desconocido');
    check(ident(actorId)&&ident(loadId)&&ident(actionId)&&warehouseAllowed.has(warehouse),'Identificador de operación / almacén inválido');
    const f=catalog.get(`${warehouse}|${loadId}`);check(f,'Carga LAB de otro almacén o inexistente');
    const permission={OPEN:'RETURN_OPEN',INCIDENT:'RETURN_INCIDENT_ADD',CLOSE:'RETURN_CLOSE',ADMIN_RESOLVE:'RETURN_ADMIN_RESOLVE'}[kind];
    validateActor(actors,actorId,warehouse,permission,f.deliveryDestination);
    check(command.sourceWarehouse===f.sourceWarehouse&&command.deliveryDestination===f.deliveryDestination,
      'Comando sin origen/destino explícitos o distintos de la carga: sin conversión automática');
    check(text(clock())&&!Number.isNaN(Date.parse(clock())),'Reloj LAB inválido');
    const digest=hash(command),earlier=s.operations[actionId];
    if(earlier){check(earlier.requestHash===digest,'CONFLICTO_IDEMPOTENCIA: mismo ID, versión diferente');return clone(earlier.result);}
    let result;
    if(kind==='OPEN')result=core.open({actorId,warehouse,loadId,actionId});
    if(kind==='INCIDENT'){
      check(command.incident&&typeof command.incident==='object','Incidencia física requerida');
      result=core.incident({actorId,warehouse,loadId,actionId,incident:command.incident});
    }
    if(kind==='CLOSE')result=core.close({actorId,warehouse,loadId,actionId,noIncidentsConfirmed:command.noIncidentsConfirmed===true});
    if(kind==='ADMIN_RESOLVE'){
      const {incidentId,decision,note}=command;
      check(ident(incidentId)&&['RESOLVED','REJECTED'].includes(decision)&&text(note)&&note.trim().length>=8,'Resolución administrativa incompleta');
      const record=core.get(actorId,loadId,warehouse).record;
      check(record?.status==='CLOSED_OPERATIONAL','La recepción física debe cerrarse primero');
      check(record.closedBy!==actorId,'Segregación de funciones: el responsable físico no resuelve');
      const issue=record.incidents.find(i=>i.incidentId===incidentId);
      check(issue&&issue.resolution==='OPEN','Incidencia original no localizada');
      const k=`${warehouse}|${loadId}|${incidentId}`;
      check(!s.administrative.resolutions[k],'Incidencia ya resuelta administrativamente');
      result={scope:'AFTER_RETURN_ONLY',incidentId,loadId,warehouse,sourceWarehouse:f.sourceWarehouse,
        deliveryDestination:f.deliveryDestination,decision,note:note.trim(),actorId,at:clock(),
        physicalRecordId:record.recordId,sourceEvidenceId:f.originalEvidence.documentId};
      s.administrative.resolutions[k]=clone(result);
    }
    s.core=memory.load();
    const event={sequence:s.audit.length+1,previous:s.audit.at(-1)?.digest??'0'.repeat(64),at:clock(),
      scope:'AFTER_RETURN_ONLY',actorId,warehouse,sourceWarehouse:f.sourceWarehouse,
      deliveryDestination:f.deliveryDestination,loadId,kind,actionId,requestHash:digest,
      resultHash:hash(result)};
    s.audit.push({...event,digest:hash(event)});
    s.operations[actionId]={requestHash:digest,result:clone(result)};
    s.stateHash=calculateStateHash(s);
    validateState(s,fixtureHash);
    await save(s);
    return clone(result);
  });
  const snapshot=async({actorId,warehouse,loadId})=>withLock((s,core)=>{
    validateActor(actors,actorId,warehouse,'RETURN_READ');
    const fixture=catalog.get(`${warehouse}|${loadId}`);check(fixture,'Carga LAB de otro origen o inexistente');
    validarPermisoDestinoLab(actors[actorId],fixture.deliveryDestination);
    const {load,record}=core.get(actorId,loadId,warehouse);
    const resolutions=Object.values(s.administrative.resolutions).filter(r=>r.loadId===loadId&&r.warehouse===warehouse);
    const pending=record?.incidents.filter(i=>!resolutions.some(r=>r.incidentId===i.incidentId)).length??0;
    return clone({load,record,resolutions,pendingAdministrative:pending,scope:'AFTER_RETURN_ONLY'});
  });
  const report=async({actorId,warehouse})=>withLock((s,core)=>{
    validateActor(actors,actorId,warehouse,'RETURN_READ');
    const base=crearInformeRecepcionLab({cargas:core.list(actorId,warehouse,{pendingOnly:false}),
      registros:core.exportLab(actorId,warehouse),almacen:warehouse});
    // La fuente R1/L5 puede incluir distintos destinos para el MISMO origen.
    // Filtrar ANTES de calcular métricas para no revelar datos de otro destino.
    const visible=base.filas.filter(row=>actors[actorId].deliveryDestinations?.includes(
      catalog.get(`${warehouse}|${row.carga}`).deliveryDestination));
    const rows=visible.map(row=>{
      const f=catalog.get(`${warehouse}|${row.carga}`),
      record=s.core.records[`${warehouse}|${row.carga}`],
      resolved=Object.values(s.administrative.resolutions).filter(x=>x.warehouse===warehouse&&x.loadId===row.carga).length;
      const open=record?.incidents?.length??0;
      return {...row,sourceWarehouse:f.sourceWarehouse,deliveryDestination:f.deliveryDestination,
        mixedGroupId:f.mixedGroupId||null,
        pendientesAdministrativos:Math.max(0,open-resolved),resueltosAdministrativos:resolved};
    });
    const counts={total:rows.length,cerradas:rows.filter(x=>x.cierre==='CERRADA_OPERATIVA').length,
      pendientes:rows.filter(x=>x.cierre!=='CERRADA_OPERATIVA'||x.incidenciasOpen>0).length,
      incidenciasAbiertas:rows.reduce((n,r)=>n+r.incidenciasOpen,0),
      sinFechaRecepcion:rows.filter(x=>x.fechaRecepcionAcreditada==='SIN_ACREDITAR').length,
      sinHoja:rows.filter(x=>x.hojaOriginalSintetica==='NO_ACREDITADA').length};
    return {scope:'AFTER_RETURN_ONLY',warehouse,rows,totals:{...counts,
      adminPending:rows.reduce((n,r)=>n+r.pendientesAdministrativos,0),
      adminResolved:rows.reduce((n,r)=>n+r.resueltosAdministrativos,0)}};
  });
  const exportCsv=async args=>{
    const r=await report(args);
    const columns=['carga','sourceWarehouse','deliveryDestination','mixedGroupId','fechaRecepcionAcreditada','cierre','pendientesAdministrativos','resueltosAdministrativos'];
    return '\ufeff'+[['VISURA RETORNO LAB FICTICIO'],columns,...r.rows.map(row=>columns.map(k=>row[k]))]
      .map(row=>row.map(csvCell).join(';')).join('\r\n')+'\r\n';
  };
  const exportCase=async({actorId,warehouse,loadId})=>{
    const snap=await snapshot({actorId,warehouse,loadId});
    const original=await crearExpedienteRecepcionLab({load:snap.load,record:snap.record});
    const payload={schema:'visura.prepara.retorno.lab.consolidado.v1',ambito:'LAB_SINTETICO_SIN_VALIDEZ_EMPRESARIAL',
      original,administrative:clone(snap.resolutions),pendingAdministrative:snap.pendingAdministrative};
    return {...payload,sha256:hash(payload)};
  };
  return Object.freeze({operate,snapshot,report,exportCsv,exportCase,
    readAudit:async({actorId,warehouse})=>withLock(s=>{
      validateActor(actors,actorId,warehouse,'RETURN_AUDIT');
      return clone(s.audit.filter(x=>x.warehouse===warehouse && actors[actorId].deliveryDestinations?.includes(
        catalog.get(`${x.warehouse}|${x.loadId}`)?.deliveryDestination)));
    })});
}
/** Propuesta de vínculo. Solo valida estructura, NUNCA consulta ni importa datos reales. */
export function comprobarContratoVinculoSoloLectura(row){
  check(row?.origin==='AUTHORIZED_READ_ONLY_P3','Origen documental no autorizado');
  validarContratoOrigenDestinoLab(row);
  check(/^LP\d{2}-\d{4,6}$/.test(row.loadId||'')&&/^[a-f0-9]{64}$/.test(row.originalSha256||''),'Carga/huella de original inválida');
  check(row.verified===true&&row.status==='publicada'&&Array.isArray(row.originalLines)&&row.originalLines.length>0,'Hoja y publicación no acreditadas');
  check(new Set(row.originalLines.map(x=>x.lineId)).size===row.originalLines.length,'Líneas duplicadas');
  return Object.freeze({linkOnly:true,warehouse:row.warehouse,sourceWarehouse:row.sourceWarehouse,
    deliveryDestination:row.deliveryDestination,loadId:row.loadId,originalSha256:row.originalSha256,
    allowedOperations:'NONE_WITHOUT_SEPARATE_AUTHORIZATION'});
}
