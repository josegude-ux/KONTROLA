// VISURA PREPARA · Control de errores de preparación (0.3.108, pedido por Jose el 17/12).
// Cada línea que el controlador marca en rojo deja un REGISTRO DE ERROR en el servidor
// (visura_p3_errores) que no se borra aunque luego se corrija la carga: así se sabe qué
// preparador se equivoca más y por qué. Un error marcado por equivocación se ANULA (queda quién).
// El preparador lo pone el servidor (el de la carga); sin preparador no se puede registrar.
const LP=/^LP[0-9]{2}-[0-9]{4,6}$/;
const HASH=/^[a-f0-9]{64}$/;
export const COLA_ERRORES="visura_errores_cola_v1";
export const TIPOS=[["falta","Falta"],["sobra","Sobra"],["cambiado","Artículo cambiado"],["roto","Roto o dañado"]];
export const MOTIVOS=[["","No lo sé"],["lectura","Leyó mal la hoja"],["ubicacion","Ubicación equivocada"],["despiste","Despiste"],["sin_existencias","No había existencias"],["otro","Otro"]];
export const nombreTipo=t=>(TIPOS.find(x=>x[0]===t)||[,""])[1];
export const nombreMotivo=m=>m?(MOTIVOS.find(x=>x[0]===m)||[,""])[1]:"";
const hashDe=load=>String(load?.pdfHash||load?.pdf_hash||"");
export const registrable=load=>LP.test(String(load?.id||""))&&HASH.test(hashDe(load));
// Falta o sobra según lo encontrado frente a lo pedido.
export function tipoPorCantidad(pedida,encontrada){return Number(encontrada)>Number(pedida)?"sobra":"falta";}
// Texto corto de un error: «Faltaban 1 (11 → 10) · Despiste».
export function textoError(e){
 const p=Number(e?.cantidad_pedida),f=Number(e?.cantidad_encontrada);
 const d=Math.abs(p-f);
 const base=e?.tipo==="falta"?"Faltaban "+d:e?.tipo==="sobra"?"Sobraban "+d:nombreTipo(e?.tipo);
 return base+" ("+p+" → "+f+")"+(e?.motivo?" · "+nombreMotivo(e.motivo):"");
}
const red=e=>/Failed to fetch|fetch failed|network|timeout|Load failed|NetworkError/i.test(String(e?.message||e));

export function crearErrores({client,storage,scope,almacen="COR_01_COR",avisar=()=>{}}){
 const KEY=COLA_ERRORES+scope;
 const leerCola=()=>{try{const v=JSON.parse(storage.getItem(KEY)||"[]");return Array.isArray(v)?v:[];}catch{return [];}};
 const guardar=c=>storage.setItem(KEY,JSON.stringify(c));
 const cache=new Map();// clave codigo|hash → Map(linea → fila)
 const clave=load=>load.id+"|"+hashDe(load);
 // Lo aceptado por el servidor se ve ya en este aparato, sin esperar a la próxima descarga.
 function aplicarEnCache(op){
  const k=op.codigo+"|"+op.hash;const m=cache.get(k)||new Map();
  if(op.tipo==="registrar")m.set(op.linea,{...(m.get(op.linea)||{}),linea:op.linea,cantidad_pedida:op.pedida,cantidad_encontrada:op.encontrada,tipo:op.tipoError,motivo:op.motivo,nota:op.nota,anulado:false});
  else if(m.has(op.linea))m.set(op.linea,{...m.get(op.linea),anulado:true});
  cache.set(k,m);
 }
 let enviando=null;
 async function enviar(){
  if(enviando)return enviando;
  enviando=(async()=>{
   for(const op of leerCola()){
    let error;
    if(op.tipo==="registrar")({error}=await client.rpc("visura_p3_error_registrar",{p_almacen:almacen,p_codigo:op.codigo,p_pdf_hash:op.hash,p_linea:op.linea,
     p_sku:op.sku,p_descripcion:op.descripcion,p_unidad:op.unidad,p_pedida:op.pedida,p_encontrada:op.encontrada,p_tipo:op.tipoError,p_motivo:op.motivo,p_nota:op.nota}));
    else ({error}=await client.rpc("visura_p3_error_anular",{p_almacen:almacen,p_codigo:op.codigo,p_pdf_hash:op.hash,p_linea:op.linea}));
    if(error&&red(error))break;
    if(!error)aplicarEnCache(op);
    if(error&&/PREPARADOR_OBLIGATORIO/.test(error.message))avisar("No se ha guardado el error de "+op.codigo+": la carga no tiene preparador.");
    else if(error&&!/REVISION_CERRADA/.test(error.message))avisar("No se ha guardado el error de "+op.codigo+" ("+error.message+").");
    guardar(leerCola().filter(x=>x.id!==op.id));
   }
  })().catch(()=>{}).finally(()=>{enviando=null;});
  return enviando;
 }
 const encolar=op=>{guardar([...leerCola(),{id:crypto.randomUUID(),...op}]);void enviar();};
 // Lo guardado en el servidor más lo que este aparato aún no ha podido enviar.
 function local(load){
  const m=new Map(cache.get(clave(load))||[]);
  for(const op of leerCola()){
   if(op.codigo!==load.id||op.hash!==hashDe(load))continue;
   if(op.tipo==="registrar")m.set(op.linea,{...(m.get(op.linea)||{}),linea:op.linea,cantidad_pedida:op.pedida,cantidad_encontrada:op.encontrada,tipo:op.tipoError,motivo:op.motivo,nota:op.nota,anulado:false,pendiente:true});
   else if(m.has(op.linea))m.set(op.linea,{...m.get(op.linea),anulado:true,pendiente:true});
  }
  return m;
 }
 async function descargar(load){
  if(!registrable(load))return local(load);
  await enviar();
  const {data,error}=await client.from("visura_p3_errores").select("linea,cantidad_pedida,cantidad_encontrada,tipo,motivo,nota,preparador_nombre,controlador_nombre,anulado,anulado_nombre,actualizado_en")
   .eq("almacen",almacen).eq("codigo",load.id).eq("pdf_hash",hashDe(load)).limit(5000);
  if(error)throw error;
  cache.set(clave(load),new Map((data||[]).map(f=>[f.linea,f])));
  return local(load);
 }
 function registrar(load,linea,product,{cantidad,tipo,motivo="",nota=""}){
  if(!registrable(load))return;
  encolar({tipo:"registrar",codigo:load.id,hash:hashDe(load),linea,sku:String(product?.sku||"").slice(0,60),descripcion:String(product?.description||"").slice(0,300),
   unidad:String(product?.unit||"").slice(0,30),pedida:Number(product?.qty)||0,encontrada:Number(cantidad),tipoError:tipo||tipoPorCantidad(product?.qty,cantidad),motivo:motivo||"",nota:String(nota||"").slice(0,1000)});
 }
 function anular(load,linea){
  if(!registrable(load))return;
  encolar({tipo:"anular",codigo:load.id,hash:hashDe(load),linea});
 }
 return {descargar,local,registrar,anular,enviar,pendientes:()=>leerCola().length};
}

// Ventana para anotar la incidencia: cantidad encontrada, tipo de fallo y motivo (opcional).
// Devuelve {cantidad,tipo,motivo,nota} o null si se cancela.
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function pedirIncidencia(product,previo=null,{alHacerFoto=null,sinMotivo=false,tipos=TIPOS.map(t=>t[0])}={}){
 return new Promise(resolve=>{
  const dlg=document.createElement("dialog");dlg.className="p3-pick cc-pick cc-error-dlg";
  const pedida=Number(product?.qty);
  dlg.innerHTML='<h3>Incidencia</h3><p><b>'+esc(product?.description||product?.sku||"Artículo")+'</b><br>Pedido en la hoja: <b>'+esc(product?.qty)+' '+esc(product?.unit||"")+'</b></p>'+
   '<label>Cantidad buena encontrada<input type="text" inputmode="decimal" autocomplete="off" data-cant value="'+esc(previo?.cantidad??"")+'"></label>'+
   '<fieldset class="cc-err-grupo"><legend>Tipo de fallo</legend>'+TIPOS.filter(([v])=>tipos.includes(v)).map(([v,t])=>'<button type="button" data-tipo="'+v+'" aria-pressed="false">'+t+'</button>').join("")+'</fieldset>'+
   (sinMotivo?"":'<fieldset class="cc-err-grupo"><legend>¿Por qué? (si lo sabes)</legend>'+MOTIVOS.map(([v,t])=>'<button type="button" data-motivo="'+v+'" aria-pressed="false">'+t+'</button>').join("")+'</fieldset>')+
   '<label>Observaciones (opcional)<input type="text" maxlength="1000" autocomplete="off" data-nota value="'+esc(previo?.nota||"")+'"></label>'+
   '<p class="cc-err-aviso" role="alert"></p>'+
   '<div class="cc-err-guardar"><button type="button" class="cc-err-ok">Guardar incidencia</button>'+(alHacerFoto?'<button type="button" class="cc-err-foto">📷 Guardar y hacer foto</button>':"")+'</div><button type="button" class="p3-cancel">Cancelar</button>';
  let tipo=tipos.includes(previo?.tipo)?previo.tipo:"",tipoManual=Boolean(tipo&&!["falta","sobra"].includes(tipo)),motivo=previo?.motivo||"",valor=null;
  const $=s=>dlg.querySelector(s);
  const pintar=()=>{
   dlg.querySelectorAll("[data-tipo]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.tipo===tipo)));
   dlg.querySelectorAll("[data-motivo]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.motivo===motivo)));
  };
  const cantidad=()=>{const t=$("[data-cant]").value.trim().replace(",",".");return /^\d+(?:\.\d+)?$/.test(t)?Number(t):null;};
  $("[data-cant]").addEventListener("input",()=>{const c=cantidad();if(c!==null&&!tipoManual){tipo=tipoPorCantidad(pedida,c);if(!tipos.includes(tipo))tipo="";pintar();}});
  dlg.querySelectorAll("[data-tipo]").forEach(b=>b.onclick=()=>{tipo=b.dataset.tipo;tipoManual=!["falta","sobra"].includes(tipo);pintar();});
  dlg.querySelectorAll("[data-motivo]").forEach(b=>b.onclick=()=>{motivo=b.dataset.motivo;pintar();});
  const guardar=()=>{
   const c=cantidad(),aviso=$(".cc-err-aviso");
   if(c===null){aviso.textContent="Escribe la cantidad encontrada.";return;}
   if(c===pedida){aviso.textContent="La cantidad es la misma que pide la hoja: no es una incidencia.";return;}
   if(c>pedida&&!tipos.includes("sobra")){aviso.textContent="Es más de lo pedido. Lo que sobra se apunta al terminar el reparto.";return;}
   if(!tipo)tipo=tipoPorCantidad(pedida,c);
   if(tipo==="falta"&&c>pedida||tipo==="sobra"&&c<pedida){aviso.textContent="La cantidad no cuadra con «"+nombreTipo(tipo)+"».";return;}
   valor={cantidad:c,tipo,motivo,nota:$("[data-nota]").value.trim()};dlg.close();return true;
  };
  $(".cc-err-ok").onclick=guardar;
  // La cámara se abre en el mismo toque: el iPhone no deja abrirla después.
  if(alHacerFoto)$(".cc-err-foto").onclick=()=>{if(guardar())alHacerFoto();};
  $(".p3-cancel").onclick=()=>{valor=null;dlg.close();};
  dlg.addEventListener("close",()=>{dlg.remove();resolve(valor);},{once:true});
  document.body.append(dlg);pintar();dlg.showModal();
  setTimeout(()=>$("[data-cant]")?.focus(),50);
 });
}
