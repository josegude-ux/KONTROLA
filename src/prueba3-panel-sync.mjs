import {createClient} from "../vendor/supabase.mjs";
import {SUPABASE_URL,SUPABASE_KEY} from "./config.mjs";

// PRUEBA_3 · Sincronización del panel de cargas entre dispositivos.
// Cada carga publicada en el servidor (kontrola_cargas + PDF original en kontrola-pdfs)
// se descarga en los dispositivos del almacén que aún no la tienen y se importa con el
// mismo lector de PDF del panel. Solo LECTURA en el servidor: no crea, cambia ni borra
// nada en Supabase. Lo que ya existe en el dispositivo nunca se sustituye ni se borra.
export const ALMACEN_P3="COR_01_COR";
export const BUCKET_PDF="kontrola-pdfs";
export const DIAS_RECIENTES=7;
export const MAX_POR_RONDA=25;
const CODE=/^LP[0-9]{2}-[0-9]{4,6}$/;
const HASH=/^[a-f0-9]{64}$/;
const FECHA=/^\d{4}-\d{2}-\d{2}$/;

function isoDia(d){return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);}
export function fechaDesde(hoy=new Date(),dias=DIAS_RECIENTES){
 const d=new Date(hoy.getTime());d.setDate(d.getDate()-dias);return isoDia(d);
}
// La ruta del PDF debe ser la del propio código y huella: no se descarga nada ajeno.
export function rutaAcreditada(row){
 const m=/^documentos\/(LP\d{2}-\d{4,6})\/([a-f0-9]{64})\.pdf$/.exec(String(row?.documento_ruta??""));
 return !!m&&m[1]===row.codigo&&m[2]===String(row.documento_hash||"").toLowerCase();
}
// Elige qué cargas del servidor faltan en este dispositivo (más recientes primero).
export function seleccionarCargasParaDescargar(rows,localLoads,{normalizar=s=>String(s||"").trim().toUpperCase(),max=MAX_POR_RONDA,omitir=new Set()}={}){
 if(!Array.isArray(rows))return [];
 const locales=new Set();
 for(const r of Array.isArray(localLoads)?localLoads:[]){try{locales.add(normalizar(r?.id));}catch{}}
 const vistos=new Set(),out=[];
 const ordenadas=[...rows].sort((a,b)=>String(b?.fecha||"").localeCompare(String(a?.fecha||"")));
 for(const r of ordenadas){
  if(!r||r.archivado===true||!CODE.test(String(r.codigo||""))||!HASH.test(String(r.documento_hash||"")))continue;
  if(!rutaAcreditada(r))continue;
  let codigo;try{codigo=normalizar(r.codigo);}catch{continue;}
  if(locales.has(codigo)||vistos.has(codigo)||omitir.has(codigo+"|"+r.documento_hash))continue;
  vistos.add(codigo);out.push(r);
  if(out.length>=max)break;
 }
 return out;
}
export function resumenRonda(res){
 const n=res.importadas||0;
 if(!n)return "";
 return n===1?"Recibida 1 carga del servidor.":"Recibidas "+n+" cargas del servidor.";
}

export function crearSincronizacionPanel({getLoads,importar,notice=()=>{},render=()=>{},normalizar,client=null,intervaloMs=120000,almacen=ALMACEN_P3,ahora=()=>new Date()}){
 if(typeof importar!=="function"||typeof getLoads!=="function")throw Error("Sincronización del panel mal configurada.");
 const db=client||createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
 // Cargas que no se han podido importar en este dispositivo: no se reintentan en bucle.
 const omitir=new Set();
 let ocupado=false,timer=null,detenido=false;
 async function sincronizar(){
  if(ocupado||detenido)return {importadas:0,omitidas:0,ocupado:true};
  if(typeof navigator!=="undefined"&&navigator.onLine===false)return {importadas:0,omitidas:0,sinRed:true};
  ocupado=true;
  const res={importadas:0,omitidas:0,errores:[]};
  try{
   const {data:sesion}=await db.auth.getUser();
   if(!sesion?.user)return res;
   const desde=fechaDesde(ahora());
   if(!FECHA.test(desde))return res;
   const {data,error}=await db.from("kontrola_cargas")
    .select("codigo,fecha,documento_ruta,documento_hash,archivado,almacen")
    .eq("almacen",almacen).eq("archivado",false).gte("fecha",desde)
    .order("fecha",{ascending:false}).limit(200);
   if(error)throw error;
   const pendientes=seleccionarCargasParaDescargar((data||[]).filter(r=>r.almacen===almacen),getLoads(),{normalizar,omitir});
   for(const row of pendientes){
    if(detenido)break;
    const marca=row.codigo+"|"+row.documento_hash;
    try{
     const {data:blob,error:e}=await db.storage.from(BUCKET_PDF).download(row.documento_ruta);
     if(e)throw e;
     const file=new File([blob],row.codigo+".pdf",{type:"application/pdf"});
     const r=await importar({file,codigo:row.codigo,hash:row.documento_hash});
     if(r==="importada")res.importadas++;
     else if(r==="ocupado")break;
     else {res.omitidas++;if(r!=="existe")omitir.add(marca);}
    }catch(err){res.errores.push(row.codigo+": "+String(err?.message||err));omitir.add(marca);}
   }
   if(res.importadas)render();
   const texto=resumenRonda(res);
   if(texto)notice(texto,"ok");
   return res;
  }finally{ocupado=false;}
 }
 const lanzar=()=>{void sincronizar().catch(e=>notice("No se han podido recibir cargas del servidor: "+String(e?.message||e),"warn"));};
 if(typeof window!=="undefined"){
  window.addEventListener("online",lanzar);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")lanzar();});
  timer=setInterval(()=>{if(document.visibilityState==="visible")lanzar();},intervaloMs);
 }
 return {sincronizar,detener(){detenido=true;if(timer)clearInterval(timer);}};
}
