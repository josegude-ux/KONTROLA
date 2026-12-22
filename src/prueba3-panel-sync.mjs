import {createClient} from "../vendor/supabase.mjs";
import {SUPABASE_URL,SUPABASE_KEY} from "./config.mjs";
import {publicarPdfEnServidor} from "./preparacion-publicacion.mjs";
import {operatingP3Route} from "./prueba3-filtros.mjs";

// PRUEBA_3 · Sincronización del panel de cargas entre dispositivos.
// Cada carga publicada en el servidor (kontrola_cargas + PDF original en kontrola-pdfs)
// se descarga en los dispositivos del almacén que aún no la tienen y se importa con el
// mismo lector de PDF del panel. Lo que ya existe en el dispositivo nunca se sustituye ni se borra.
// En sentido contrario, las cargas importadas en este dispositivo que no llegaron a publicarse
// (por ejemplo en iPhone, o sin cobertura) se publican con el flujo normal de Preparación,
// solo si el usuario es responsable o administración y la carga no está descartada.
// Los cambios hechos a mano de destino y ruta se guardan en visura_p3_ajustes (cola local si no
// hay red) y se aplican en los demás dispositivos. Gana el último cambio recibido por el servidor.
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
// Cabecera de cada hoja (repartidor, acompañante y observaciones) que hay que subir al servidor
// para que la verificación física la vea en todos los móviles. Solo lo nuevo o cambiado.
const limpio=(v,max)=>String(v??"").replace(/\s+/g," ").trim().slice(0,max);
export function cabecerasParaEnviar(locales,enviadas={},{max=1000}={}){
 const out=[];
 for(const r of Array.isArray(locales)?locales:[]){
  const codigo=String(r?.id||"");
  if(!CODE.test(codigo))continue;
  const destino=operatingP3Route(r);
  const fila={codigo,repartidor:limpio(r.driver,200),acompanante:limpio(r.companion,200),observaciones:limpio(r.observations,1000),destino:destino==="FERROL"?"FERROL":"CORUÑA"};
  const firma=fila.repartidor+"|"+fila.acompanante+"|"+fila.observaciones+"|"+fila.destino;
  if(enviadas[codigo]===firma)continue;
  out.push({...fila,firma});
  if(out.length>=max)break;
 }
 return out;
}
export function resumenRonda(res){
 const n=res.importadas||0,e=res.enviadas||0,partes=[];
 if(n)partes.push(n===1?"Recibida 1 carga del servidor.":"Recibidas "+n+" cargas del servidor.");
 if(e)partes.push(e===1?"Enviada al servidor 1 carga que faltaba.":"Enviadas al servidor "+e+" cargas que faltaban.");
 const a=res.ajustesRecibidos||0;
 if(a)partes.push(a===1?"Actualizado 1 destino o ruta cambiado en otro aparato.":"Actualizados "+a+" destinos o rutas cambiados en otro aparato.");
 return partes.join(" ");
}
// Cargas del dispositivo que pueden faltar en el servidor: importadas aquí, recientes,
// activas y con huella válida. Se comprueba después contra el servidor antes de enviar.
export function candidatasParaEnviar(locales,{desde,dia,esActiva=()=>true,omitir=new Set(),normalizar=s=>String(s||"").trim().toUpperCase(),max=MAX_POR_RONDA,ahora=new Date()}={}){
 const out=[],vistos=new Set();
 // Lo importado hace menos de 3 minutos lo está publicando todavía la importación normal.
 const limite=ahora.getTime()-180000;
 for(const r of Array.isArray(locales)?locales:[]){
  if(!r||r.origen==="servidor"||!HASH.test(String(r.pdfHash||"")))continue;
  let codigo;try{codigo=normalizar(r.id);}catch{continue;}
  if(!CODE.test(codigo)||codigo!==r.id||vistos.has(codigo)||omitir.has(codigo+"|"+r.pdfHash))continue;
  if(Date.parse(r.updatedAt||"")>limite)continue;
  const d=typeof dia==="function"?dia(r):"";
  if(!FECHA.test(d)||(desde&&d<desde))continue;
  let activa=false;try{activa=esActiva(r)===true;}catch{}
  if(!activa)continue;
  vistos.add(codigo);out.push(r);
  if(out.length>=max)break;
 }
 return out;
}

export const CAMPOS_AJUSTE=Object.freeze({destino:"destination",ruta:"route"});
const DESTINOS=new Set(["","CORUÑA","FERROL"]);
export function ajusteValido(campo,valor){
 const v=String(valor??"").trim();
 if(campo==="destino")return DESTINOS.has(v);
 if(campo==="ruta")return v.length<=120;
 return false;
}
// Cambios del servidor que hay que aplicar a las cargas del dispositivo. No toca un campo con
// un cambio propio aún pendiente de enviar.
export function ajustesParaAplicar(filas,locales,pendientes={}){
 const porId=new Map((Array.isArray(locales)?locales:[]).map(r=>[r?.id,r]));
 const out=[];
 for(const f of Array.isArray(filas)?filas:[]){
  const r=porId.get(f?.codigo);if(!r)continue;
  const cambios={};
  for(const [campo,propiedad] of Object.entries(CAMPOS_AJUSTE)){
   const valor=f[campo];
   if(valor==null||!ajusteValido(campo,valor))continue;
   if(pendientes[f.codigo+"|"+campo])continue;
   if(String(r[propiedad]??"")!==valor)cambios[propiedad]=valor;
  }
  if(Object.keys(cambios).length)out.push({codigo:f.codigo,cambios});
 }
 return out;
}

// Hojas enviadas a imprimir: cola local (sin red) → visura_p3_impresiones. Se agrupan por hora
// de impresión para mandar cada lote de una vez.
export function lotesImpresion(cola){
 const porHora=new Map();
 for(const [codigo,en] of Object.entries(cola&&typeof cola==="object"?cola:{})){
  if(!CODE.test(codigo)||!Number.isFinite(Date.parse(en)))continue;
  if(!porHora.has(en))porHora.set(en,[]);
  porHora.get(en).push(codigo);
 }
 const out=[];
 for(const [en,codigos] of porHora)for(let i=0;i<codigos.length;i+=200)out.push({en,codigos:codigos.slice(i,i+200).sort()});
 return out.sort((a,b)=>a.en.localeCompare(b.en));
}
// Une lo que dice el servidor con lo pendiente de enviar de este aparato.
export function mezclarImpresiones(servidor,cola){
 const out=new Map(servidor instanceof Map?servidor:[]);
 for(const [codigo,en] of Object.entries(cola&&typeof cola==="object"?cola:{})){
  const previa=out.get(codigo);
  if(!previa)out.set(codigo,{veces:1,ultima_en:en,pendiente:true});
  else if(String(en)>String(previa.ultima_en||""))out.set(codigo,{...previa,ultima_en:en,pendiente:true});
 }
 return out;
}

export function crearSincronizacionPanel({getLoads,importar,notice=()=>{},render=()=>{},normalizar,client=null,intervaloMs=120000,almacen=ALMACEN_P3,ahora=()=>new Date(),
 envio=null,ajustes=null,impresiones=null,observaciones=false,esperaDescarteMs=6000}){
 // impresiones: {storage, clave}
 // ajustes: {storage, clave, aplicar(codigo,cambios)->bool}
 // envio: {leerOriginal(id)->Blob|null, huella(blob)->hex, dia(r)->"AAAA-MM-DD", esActiva(r)->bool}
 if(typeof importar!=="function"||typeof getLoads!=="function")throw Error("Sincronización del panel mal configurada.");
 const db=client||createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
 // Cargas que no se han podido importar en este dispositivo: no se reintentan en bucle.
 const omitir=new Set();
 const omitirEnvio=new Set();
 let ocupado=false,timer=null,detenido=false,perfil=null;
 async function puedePublicar(){
  if(!perfil){
   const {data,error}=await db.rpc("kontrola_mi_perfil");
   if(error)throw error;
   perfil=(Array.isArray(data)?data[0]:data)||{};
  }
  return perfil.activo===true&&["responsable","administrador"].includes(perfil.rol);
 }
 async function publicar({file,parsed}){
  if(!(await puedePublicar()))throw Error("Solo responsable o administración puede publicar desde Preparación");
  const bytes=await (typeof file.arrayBuffer==="function"?file.arrayBuffer():new Response(file).arrayBuffer());
  return publicarPdfEnServidor({client:db,bucket:BUCKET_PDF,name:file.name||(parsed.id+".pdf"),bytes,parsed});
 }
 function leerCola(){
  if(!ajustes)return {};
  try{const v=JSON.parse(ajustes.storage.getItem(ajustes.clave)||"{}");return v&&typeof v==="object"&&!Array.isArray(v)?v:{};}catch{return {};}
 }
 function escribirCola(cola){try{ajustes.storage.setItem(ajustes.clave,JSON.stringify(cola));return true;}catch{return false;}}
 function guardarAjuste(codigo,campo,valor){
  if(!ajustes||!(campo in CAMPOS_AJUSTE)||!CODE.test(String(codigo||"")))return false;
  const v=String(valor??"").trim();
  if(!ajusteValido(campo,v))return false;
  const cola=leerCola();cola[codigo+"|"+campo]={codigo,campo,valor:v,en:ahora().toISOString()};
  const ok=escribirCola(cola);
  void enviarAjustes().catch(()=>{});
  return ok;
 }
 let enviandoAjustes=null;
 function enviarAjustes(res={ajustesEnviados:0,errores:[]}){
  if(!ajustes)return Promise.resolve(res);
  if(enviandoAjustes)return enviandoAjustes.then(()=>res);
  enviandoAjustes=(async()=>{
   if(typeof navigator!=="undefined"&&navigator.onLine===false)return res;
   for(const [clave,item] of Object.entries(leerCola())){
    if(detenido)break;
    const {error}=await db.rpc("visura_p3_guardar_ajuste",{p_almacen:almacen,p_codigo:item.codigo,p_campo:item.campo,p_valor:item.valor});
    const cola=leerCola();
    if(error){
     // Datos o permisos rechazados por el servidor: no se reintentan. Fallo de red: se conservan.
     const definitivo=["22023","42501"].includes(String(error.code||""));
     res.errores.push(item.codigo+": "+String(error.message||error));
     if(!definitivo)break;
    }else res.ajustesEnviados++;
    // Solo se retira si nadie lo ha vuelto a cambiar mientras se enviaba.
    if(cola[clave]&&cola[clave].en===item.en){delete cola[clave];escribirCola(cola);}
   }
   return res;
  })().finally(()=>{enviandoAjustes=null;});
  return enviandoAjustes;
 }
 async function recibirAjustes(res){
  if(!ajustes||detenido)return;
  const desde=new Date(ahora().getTime()-14*86400000).toISOString();
  const {data,error}=await db.from("visura_p3_ajustes").select("codigo,destino,ruta,actualizado_en")
   .eq("almacen",almacen).gte("actualizado_en",desde).order("actualizado_en",{ascending:true}).limit(1000);
  if(error)throw error;
  for(const a of ajustesParaAplicar(data,getLoads(),leerCola())){
   if(ajustes.aplicar(a.codigo,a.cambios))res.ajustesRecibidos++;
  }
 }
 // ---- Cabeceras (repartidor y observaciones) ----
 const almacenLocal=(()=>{try{return typeof localStorage!=="undefined"?localStorage:null;}catch{return null;}})();
 const CLAVE_CAB="visura_p3_cabeceras_enviadas_"+almacen;
 async function enviarCabeceras(res){
  let enviadas={};
  try{enviadas=JSON.parse(almacenLocal?.getItem(CLAVE_CAB)||"{}")||{};}catch{}
  const filas=cabecerasParaEnviar(getLoads(),enviadas);
  // En lotes de 200 (límite del servidor); lo enviado se recuerda para no repetirlo.
  for(let i=0;i<filas.length&&!detenido;i+=200){
   const lote=filas.slice(i,i+200);
   const {error}=await db.rpc("visura_p3_guardar_cabeceras",{p_almacen:almacen,p_filas:lote.map(({firma,...f})=>f)});
   if(error)throw error;
   for(const f of lote)enviadas[f.codigo]=f.firma;
   try{almacenLocal?.setItem(CLAVE_CAB,JSON.stringify(enviadas));}catch{}
   res.cabecerasEnviadas=(res.cabecerasEnviadas||0)+lote.length;
  }
 }
 // Observaciones de las cargas que aún no están en este aparato, para poder buscarlas y verlas.
 let observacionesServidor=new Map();
 async function recibirObservaciones(){
  if(!observaciones||detenido)return false;
  const desde=new Date(ahora().getTime()-14*86400000).toISOString();
  const {data,error}=await db.from("visura_p3_cabeceras").select("codigo,observaciones")
   .eq("almacen",almacen).gte("actualizado_en",desde).order("actualizado_en",{ascending:false}).limit(1000);
  if(error)throw error;
  const nuevas=new Map((data||[]).filter(f=>f.observaciones).map(f=>[f.codigo,f.observaciones]));
  const cambio=nuevas.size!==observacionesServidor.size||[...nuevas].some(([c,o])=>observacionesServidor.get(c)!==o);
  observacionesServidor=nuevas;
  return cambio;
 }
 // ---- Hojas impresas ----
 let impresasServidor=new Map();
 function leerColaImp(){
  if(!impresiones)return {};
  try{const v=JSON.parse(impresiones.storage.getItem(impresiones.clave)||"{}");return v&&typeof v==="object"&&!Array.isArray(v)?v:{};}catch{return {};}
 }
 function escribirColaImp(c){try{impresiones.storage.setItem(impresiones.clave,JSON.stringify(c));return true;}catch{return false;}}
 function marcarImpresas(codigos){
  if(!impresiones)return false;
  const en=ahora().toISOString(),cola=leerColaImp();
  let n=0;
  for(const c of Array.isArray(codigos)?codigos:[])if(CODE.test(String(c||""))){cola[c]=en;n++;}
  if(!n)return false;
  const ok=escribirColaImp(cola);
  void enviarImpresiones().then(()=>render()).catch(()=>{});
  return ok;
 }
 let enviandoImp=null;
 function enviarImpresiones(res={impresionesEnviadas:0,errores:[]}){
  if(!impresiones)return Promise.resolve(res);
  if(enviandoImp)return enviandoImp.then(()=>res);
  enviandoImp=(async()=>{
   if(typeof navigator!=="undefined"&&navigator.onLine===false)return res;
   for(const lote of lotesImpresion(leerColaImp())){
    if(detenido)break;
    const {data,error}=await db.rpc("visura_p3_marcar_impresas",{p_almacen:almacen,p_codigos:lote.codigos,p_en:lote.en});
    if(error){
     const definitivo=["22023","42501"].includes(String(error.code||""));
     res.errores.push("impresión: "+String(error.message||error));
     if(!definitivo)break;
    }else{
     res.impresionesEnviadas+=lote.codigos.length;
     for(const f of Array.isArray(data)?data:[])impresasServidor.set(f.out_codigo,{veces:f.out_veces,ultima_en:f.out_ultima_en});
    }
    // Solo se retira lo que no se ha vuelto a imprimir mientras se enviaba.
    const cola=leerColaImp();
    for(const c of lote.codigos)if(cola[c]===lote.en)delete cola[c];
    escribirColaImp(cola);
   }
   return res;
  })().finally(()=>{enviandoImp=null;});
  return enviandoImp;
 }
 async function recibirImpresiones(){
  if(!impresiones||detenido)return;
  const desde=new Date(ahora().getTime()-14*86400000).toISOString();
  const {data,error}=await db.from("visura_p3_impresiones").select("codigo,veces,ultima_en")
   .eq("almacen",almacen).gte("ultima_en",desde).limit(2000);
  if(error)throw error;
  const m=new Map();for(const f of data||[])m.set(f.codigo,{veces:f.veces,ultima_en:f.ultima_en});
  const firma=x=>JSON.stringify([...x].sort((a,b)=>a[0].localeCompare(b[0])));
  const cambio=firma(m)!==firma(impresasServidor);
  impresasServidor=m;
  return cambio;
 }
 function impresas(){return mezclarImpresiones(impresasServidor,leerColaImp());}
 // Para el cotejo con el Excel: qué códigos tiene ya el servidor y cuáles constan impresos.
 async function consultarCodigos(codigos){
  const lista=[...new Set((Array.isArray(codigos)?codigos:[]).filter(c=>CODE.test(String(c||""))))];
  const publicadas=new Set();
  if(!lista.length)return {publicadas,impresas:impresas()};
  const {data:sesion}=await db.auth.getUser();
  if(!sesion?.user)throw Error("Inicia sesión en VISURA PREPARA para cotejar con el servidor");
  for(let i=0;i<lista.length;i+=150){
   const parte=lista.slice(i,i+150);
   const {data,error}=await db.from("kontrola_cargas").select("codigo").eq("almacen",almacen).in("codigo",parte);
   if(error)throw error;
   for(const f of data||[])publicadas.add(f.codigo);
   if(impresiones){
    const r=await db.from("visura_p3_impresiones").select("codigo,veces,ultima_en").eq("almacen",almacen).in("codigo",parte);
    if(r.error)throw r.error;
    for(const f of r.data||[])impresasServidor.set(f.codigo,{veces:f.veces,ultima_en:f.ultima_en});
   }
  }
  try{await enviarImpresiones();}catch{}
  return {publicadas,impresas:impresas()};
 }
 // Al subir un PDF: ¿consta esa carga como descartada en el servidor? Solo lectura; si no se puede
 // saber (sin red, sin sesión o sin respuesta a tiempo) devuelve "desconocido".
 async function estadoDescarte(codigo){
  if(typeof navigator!=="undefined"&&navigator.onLine===false)return "desconocido";
  let reloj;
  const demora=new Promise(ok=>{reloj=setTimeout(()=>ok({error:"demora"}),esperaDescarteMs);});
  try{
   const {data,error}=await Promise.race([db.from("visura_f3a_estados").select("lp,estado").eq("almacen",almacen).in("lp",[codigo]),demora]);
   if(error||!Array.isArray(data))return "desconocido";
   return data.some(f=>f.lp===codigo&&f.estado==="descartada")?"descartada":"libre";
  }catch{return "desconocido";}finally{clearTimeout(reloj);}
 }
 async function enviarPendientes(res,desde){
  if(!envio||detenido||!(await puedePublicar()))return;
  const candidatas=candidatasParaEnviar(getLoads(),{desde,dia:envio.dia,esActiva:envio.esActiva,omitir:omitirEnvio,normalizar,ahora:ahora()});
  if(!candidatas.length)return;
  const {data,error}=await db.from("kontrola_cargas").select("codigo").eq("almacen",almacen).in("codigo",candidatas.map(r=>r.id));
  if(error)throw error;
  const enServidor=new Set((data||[]).map(r=>r.codigo));
  for(const r of candidatas){
   if(detenido)break;
   if(enServidor.has(r.id))continue;
   const marca=r.id+"|"+r.pdfHash;
   try{
    const blob=await envio.leerOriginal(r.id);
    if(!blob||await envio.huella(blob)!==r.pdfHash){omitirEnvio.add(marca);continue;}
    const file=new File([blob],r.id+".pdf",{type:"application/pdf"});
    await publicar({file,parsed:r});
    omitirEnvio.add(marca);
    res.enviadas++;
   }catch(err){res.errores.push(r.id+": "+String(err?.message||err));omitirEnvio.add(marca);}
  }
 }
 async function sincronizar(){
  if(ocupado||detenido)return {importadas:0,omitidas:0,ocupado:true};
  if(typeof navigator!=="undefined"&&navigator.onLine===false)return {importadas:0,omitidas:0,sinRed:true};
  ocupado=true;
  const res={importadas:0,omitidas:0,enviadas:0,ajustesEnviados:0,ajustesRecibidos:0,impresionesEnviadas:0,errores:[]};
  try{
   const {data:sesion}=await db.auth.getUser();
   if(!sesion?.user)return res;
   const desde=fechaDesde(ahora());
   if(!FECHA.test(desde))return res;
   const {data,error}=await db.from("kontrola_cargas")
    .select("codigo,fecha,documento_ruta,documento_hash,archivado,almacen")
    .eq("almacen",almacen).eq("archivado",false).gte("fecha",desde)
    .order("fecha",{ascending:false}).limit(1000);
   if(error)throw error;
   const delAlmacen=(data||[]).filter(r=>r.almacen===almacen);
   const pendientes=seleccionarCargasParaDescargar(delAlmacen,getLoads(),{normalizar,omitir});
   // Las marcas de impresa van primero: si no, las cargas recién bajadas salen un rato como «Sin imprimir».
   if(impresiones&&pendientes.length){try{if(await recibirImpresiones())render();}catch{/* se reintenta al final de la ronda */}}
   let recibidas=0;
   for(const row of pendientes){
    if(detenido)break;
    const marca=row.codigo+"|"+row.documento_hash;
    try{
     const {data:blob,error:e}=await db.storage.from(BUCKET_PDF).download(row.documento_ruta);
     if(e)throw e;
     const file=new File([blob],row.codigo+".pdf",{type:"application/pdf"});
     const r=await importar({file,codigo:row.codigo,hash:row.documento_hash});
     if(r==="importada"){res.importadas++;if(++recibidas%5===0)notice("Recibiendo cargas del servidor… "+recibidas+" de "+pendientes.length+".");}
     else if(r==="ocupado")break;
     else {res.omitidas++;if(r!=="existe")omitir.add(marca);}
    }catch(err){res.errores.push(row.codigo+": "+String(err?.message||err));omitir.add(marca);}
   }
   try{await enviarPendientes(res,desde);}catch(err){res.errores.push("envío: "+String(err?.message||err));}
   try{await enviarAjustes(res);await recibirAjustes(res);}catch(err){res.errores.push("ajustes: "+String(err?.message||err));}
   try{await enviarCabeceras(res);}catch(err){res.errores.push("cabeceras: "+String(err?.message||err));}
   try{res.observacionesLeidas=await recibirObservaciones();}catch(err){res.errores.push("observaciones: "+String(err?.message||err));}
   if(impresiones){try{await enviarImpresiones(res);res.impresionesLeidas=await recibirImpresiones();}catch(err){res.errores.push("impresiones: "+String(err?.message||err));}}
   if(res.importadas||res.ajustesRecibidos||res.impresionesLeidas||res.observacionesLeidas)render();
   const texto=resumenRonda(res);
   if(texto)notice(texto,"ok");
   // Si aún faltan cargas, la siguiente tanda va seguida: no se espera a la próxima ronda.
   res.quedan=seleccionarCargasParaDescargar(delAlmacen,getLoads(),{normalizar,omitir}).length;
   if(res.importadas&&res.quedan&&!detenido&&typeof window!=="undefined")setTimeout(lanzar,500);
   return res;
  }finally{ocupado=false;}
 }
 const lanzar=()=>{void sincronizar().catch(e=>notice("No se han podido recibir cargas del servidor: "+String(e?.message||e),"warn"));};
 if(typeof window!=="undefined"){
  window.addEventListener("online",lanzar);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")lanzar();});
  timer=setInterval(()=>{if(document.visibilityState==="visible")lanzar();},intervaloMs);
 }
 return {sincronizar,publicar,guardarAjuste,marcarImpresas,impresas,observaciones:()=>observacionesServidor,consultarCodigos,estadoDescarte,detener(){detenido=true;if(timer)clearInterval(timer);}};
}
