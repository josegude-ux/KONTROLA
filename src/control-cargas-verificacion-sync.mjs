// VISURA PREPARA · Control de Cargas: verificación física compartida entre móviles.
// Lo que se marca en una carga (comprobado, incidencia de cantidad, cierre) se guarda en el
// servidor (visura_p3_verif_lineas / visura_p3_verif_cierres) y se descarga en los demás móviles.
// Sin red, cada marca queda en una cola del aparato y se envía al volver la conexión.
// Gana el último cambio. La revisión local sigue funcionando igual si no hay servidor.
import {getReview,saveReview} from "./control-cargas-checklist.mjs";

const LP=/^LP[0-9]{2}-[0-9]{4,6}$/;
const HASH=/^[a-f0-9]{64}$/;
export const COLA_PREFIX="visura_verif_cola_v1";
const hashDe=load=>String(load?.pdfHash||load?.pdf_hash||"");
export const sincronizable=load=>LP.test(String(load?.id||""))&&HASH.test(hashDe(load));

// Revisión resultante: lo del servidor + lo que este móvil aún no ha podido enviar.
export function fusionar(review,filas,cierre,cola){
 const lines={};
 for(const f of filas||[]){
  lines[f.linea]={status:f.estado,actualQty:f.estado==="incident"?Number(f.cantidad):null,note:f.estado==="incident"?String(f.nota||""):"",at:f.en,by:f.actor_nombre||""};
 }
 let closedAt=cierre?.en||null,incidentsAccepted=cierre?!!cierre.incidencias_aceptadas:review.incidentsAccepted;
 for(const op of cola||[]){
  if(op.tipo==="marcar"){
   if(op.estado==="pending")delete lines[op.linea];
   else lines[op.linea]={status:op.estado,actualQty:op.estado==="incident"?Number(op.cantidad):null,note:op.estado==="incident"?String(op.nota||""):"",at:op.en};
  }else if(op.tipo==="cerrar"&&!closedAt){closedAt=op.en;incidentsAccepted=!!op.incidencias;}
 }
 return {...review,lines,closedAt,incidentsAccepted,sincronizado:true};
}
// Marcas locales de antes de compartir la verificación: se suben una vez.
export function opsIniciales(load,review){
 const ops=Object.entries(review.lines||{}).map(([linea,l])=>({tipo:"marcar",codigo:load.id,hash:hashDe(load),linea:Number(linea),estado:l.status,cantidad:l.status==="incident"?l.actualQty:null,nota:l.note||"",en:l.at||review.updatedAt}));
 if(review.closedAt)ops.push({tipo:"cerrar",codigo:load.id,hash:hashDe(load),incidencias:!!review.incidentsAccepted,en:review.closedAt});
 return ops;
}
const igual=(a,b)=>JSON.stringify({l:a.lines,c:a.closedAt||null})===JSON.stringify({l:b.lines,c:b.closedAt||null});
const red=e=>/Failed to fetch|fetch failed|network|timeout|Load failed|NetworkError/i.test(String(e?.message||e));

export function crearSyncVerificacion({client,storage,scope,almacen="COR_01_COR"}){
 const KEY=COLA_PREFIX+scope;
 const leer=()=>{try{const v=JSON.parse(storage.getItem(KEY)||"[]");return Array.isArray(v)?v:[];}catch{return [];}};
 const guardar=c=>storage.setItem(KEY,JSON.stringify(c));
 const encolar=ops=>{if(!ops.length)return;guardar([...leer(),...ops.map(op=>({id:crypto.randomUUID(),...op}))]);};
 let enviando=null;
 async function enviar(){
  if(enviando)return enviando;
  enviando=(async()=>{
   for(const op of leer()){
    let error;
    if(op.tipo==="marcar")({error}=await client.rpc("visura_p3_verif_marcar",{p_almacen:almacen,p_codigo:op.codigo,p_pdf_hash:op.hash,p_linea:op.linea,p_estado:op.estado,p_cantidad:op.cantidad??null,p_nota:op.nota||"",p_en:op.en||null}));
    else ({error}=await client.rpc("visura_p3_verif_cerrar",{p_almacen:almacen,p_codigo:op.codigo,p_pdf_hash:op.hash,p_incidencias:!!op.incidencias}));
    if(error&&red(error))break;
    // Aceptada o rechazada por el servidor (p. ej. revisión ya cerrada): sale de la cola.
    guardar(leer().filter(x=>x.id!==op.id));
   }
  })().catch(()=>{}).finally(()=>{enviando=null;});
  return enviando;
 }
 async function descargar(loads){
  const propias=(loads||[]).filter(sincronizable);
  if(!propias.length)return false;
  await enviar();
  const codigos=[...new Set(propias.map(l=>l.id))];
  const filas=[],cierres=[];
  for(let i=0;i<codigos.length;i+=100){
   const parte=codigos.slice(i,i+100);
   const [a,b]=await Promise.all([
    client.from("visura_p3_verif_lineas").select("codigo,pdf_hash,linea,estado,cantidad,nota,actor_nombre,en").eq("almacen",almacen).in("codigo",parte).limit(20000),
    client.from("visura_p3_verif_cierres").select("codigo,pdf_hash,incidencias_aceptadas,actor_nombre,en").eq("almacen",almacen).in("codigo",parte)
   ]);
   if(a.error)throw a.error;if(b.error)throw b.error;
   filas.push(...(a.data||[]));cierres.push(...(b.data||[]));
  }
  let cambios=false,nuevas=[];
  for(const load of propias){
   const {review,stale}=getReview(storage,scope,load);
   if(stale)continue;
   const h=hashDe(load);
   const deLaCarga=filas.filter(f=>f.codigo===load.id&&f.pdf_hash===h);
   const cierre=cierres.find(c=>c.codigo===load.id&&c.pdf_hash===h)||null;
   if(!review.sincronizado&&(Object.keys(review.lines||{}).length||review.closedAt)){
    const ops=opsIniciales(load,review);encolar(ops);nuevas.push(...ops);
   }
   const cola=leer().filter(op=>op.codigo===load.id&&op.hash===h);
   const final=fusionar(review,deLaCarga,cierre,cola);
   if(!igual(final,review)||!review.sincronizado){saveReview(storage,scope,final);cambios=true;}
  }
  if(nuevas.length)void enviar();
  return cambios;
 }
 function marcar(load,linea,estado,cantidad,nota,en=new Date().toISOString()){
  if(!sincronizable(load))return;
  encolar([{tipo:"marcar",codigo:load.id,hash:hashDe(load),linea,estado,cantidad:estado==="incident"?cantidad:null,nota:estado==="incident"?String(nota||""):"",en}]);
  void enviar();
 }
 function cerrar(load,incidencias,en=new Date().toISOString()){
  if(!sincronizable(load))return;
  encolar([{tipo:"cerrar",codigo:load.id,hash:hashDe(load),incidencias:!!incidencias,en}]);
  void enviar();
 }
 return {descargar,marcar,cerrar,enviar,pendientes:()=>leer().length};
}
