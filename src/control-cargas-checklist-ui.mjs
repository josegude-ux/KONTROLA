import {readLoads,getReview,saveReview,markLine,reviewSummary,closeReview,verificationAllowed} from "./control-cargas-checklist.mjs";
import {operatingP3Route} from "./prueba3-filtros.mjs";
import {apodosEquipo} from "./apodos-repartidores.mjs";
import {combinarCargas} from "./control-cargas-servidor.mjs";
import {sincronizable} from "./control-cargas-verificacion-sync.mjs";
import {pedirIncidencia,textoError} from "./errores-preparacion.mjs";
import {admiteFotos} from "./fotos-carga.mjs";
import {abrirCorreoFotos} from "./correo-fotos.mjs";
import {diasDeCargas,diaDeTrabajo,diaDeCarga,fechaHoy,esDelDia,filaPreparacion,estadoTarjeta,ordenarPorEstado} from "./control-cargas-preparacion.mjs";

// Solo presentación: no se altera el contrato local ni el formato de las revisiones.
const FEATURES=Object.freeze({compact:true,tap:true,pending:true,groups:true,sticky:true});
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const statusOf=(review,index)=>review.lines[index]?.status||"pending";
// Estado visual de la verificación, no del tiempo de preparación ni del transporte.
// Solo un cierre confirmado convierte una carga en Finalizada.
export function estadoTarjetaVerificacion(review,summary){
 if(review?.closedAt)return "finalizada";
 return Number(summary?.checked)>0?"en-proceso":"pendiente";
}
const aisleOf=product=>{
 const location=String(product?.location||"").trim().toUpperCase();
 const match=location.match(/^([A-Z]{1,4}\d{2,3})(?=$|[-\s])/);
 return match?.[1]||(location.startsWith("ZFRIO")?"FRÍO":location?"OTRAS UBICACIONES":"SIN UBICACIÓN");
};
// Repartidor (con apodo) y observaciones de la cabecera de la hoja de carga.
// El repartidor que guarda el servidor a veces es un código (p. ej. «CC0»): solo se usa si parece un nombre.
const pareceNombre=v=>/[A-ZÁÉÍÓÚÑ]{2,}\s+[A-ZÁÉÍÓÚÑ]{2,}/i.test(String(v||""));
export function datosReparto(load){
 const conductor=String(load?.driver||"").trim();
 const equipo=[pareceNombre(conductor)||load?.origen!=="servidor"||load?.cabeceraCompartida?conductor:"",String(load?.companion||"").trim()].filter(Boolean).join(" / ");
 return {repartidor:equipo?apodosEquipo(equipo):"",observaciones:String(load?.observations||load?.observaciones||"").replace(/\s+/g," ").trim()};
}
// Una matrícula siempre lleva números: si el PDF no la trae, el lector coge la palabra siguiente («Huecos»).
export function matriculaDe(load){
 return [load?.plate,load?.matricula,String(load?.truck||"").replace(/^CR/i,"")].map(v=>String(v||"").trim())
  .find(v=>/\d/.test(v)&&!/^huecos/i.test(v))||"";
}
const MODE_KEY="visura_prepara_verificacion_modo_v1";
// Buscador de artículos dentro de una carga: descripción, código o ubicación, sin tildes ni mayúsculas.
const normalizar=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es-ES").trim();
export function articuloCoincide(product,termino,nombre=""){
 const palabras=normalizar(termino).split(/\s+/).filter(Boolean);
 if(!palabras.length)return true;
 const texto=normalizar([product?.description,nombre,product?.sku,product?.location].join(" "));
 return palabras.every(p=>texto.includes(p));
}
export function createChecklistUI(root,scope,storage=localStorage,{incidencias=null,preparacion=null,iniciarEnPanel=null,verificacion=null,fichaArticulo=null,servidor=null,errores=null,elegirPreparador=null,fotos=null,archivadas=[],nombres=null}={}){
 // Nombre escrito por el administrador (src/nombres-articulo.mjs) o, si no hay, el del ERP.
 const nombreDe=product=>nombres?nombres.de(product):String(product?.description??"");
 let nombresEn=0;
 async function cargarNombres(){
  if(!nombres||disposed)return;
  nombresEn=Date.now();
  try{if(await nombres.descargar()&&tranquilo())render();}catch{}
 }
 // Estado de preparación compartido (panel de hojas de carga): solo lectura.
 let filasPrep=[],prepCargada=false,verTodas=false,destino="CORUÑA",modo="preparacion";
 // Verificación compartida entre móviles: descarga lo marcado en otros aparatos.
 let sincronizando=false,timerSync=null;
 const tranquilo=()=>!incSub&&!disposed&&!undo&&!finalReviewOpen&&!openMenu&&!document.querySelector("dialog[open]")&&
  !["INPUT","TEXTAREA","SELECT"].includes(document.activeElement?.tagName);
 async function sincronizar(){
  if(!verificacion||sincronizando||disposed)return;
  sincronizando=true;
  try{if(await verificacion.descargar(read())&&tranquilo())render();}catch{}
  finally{sincronizando=false;}
  if(selected){try{void cargarErrores(read().find(l=>l.id===selected));}catch{}}
  if(fotos){fotos.reintentar();if(selected&&!document.querySelector("dialog[open]"))fotos.descargar(selected).catch(()=>{});}
 }
 if(verificacion)timerSync=setInterval(()=>{if(document.visibilityState==="visible"&&navigator.onLine!==false){void sincronizar();if(Date.now()-nombresEn>60000)void cargarNombres();}},15000);
 async function cargarPreparacion(){
  if(!preparacion)return;
  try{const filas=await preparacion();if(Array.isArray(filas)){filasPrep=filas;prepCargada=true;if(!selected&&!incSub&&!disposed&&document.activeElement?.id!=="ccSearch")render();}}catch{}
 }
 // Control de incidencias de recepción: pantalla aparte dentro de esta misma vista.
 let incSub=null,incSerial=0;
 function cerrarIncidencias(){incSub?.clear?.();incSub=null;render();}
 function abrirIncidencias(tipo,load,fila){
  if(!incidencias||disposed)return;
  resetDisplay();root.classList.remove("cc-active","cc-mode-single");
  root.closest("#controlChecklistView")?.classList.remove("cc-detail-open");
  incSub=tipo==="resumen"?incidencias.abrirResumen(root,{onClose:cerrarIncidencias})
   :incidencias.abrirCarga(root,load,fila,{onClose:cerrarIncidencias});
  window.scrollTo?.({top:0,behavior:"instant"});
 }
 // Rellena, sin bloquear la lista, el botón «Incidencias» de cada carga finalizada.
 async function decorarIncidencias(loads,serial){
  let estados;
  try{estados=await incidencias.estados(loads);}
  catch{if(serial===incSerial){const n=root.querySelector("#ccIncAviso");if(n)n.textContent="No se ha podido consultar el estado de las incidencias (¿sin conexión?).";}return;}
  if(serial!==incSerial||incSub||selected||disposed)return;
  root.querySelectorAll("[data-inc-slot]").forEach(slot=>{
   const info=estados.get(slot.dataset.incSlot);
   if(!info?.finalizada)return;
   const load=loads.find(l=>l.id===slot.dataset.incSlot);
   const texto=info.total?(info.total+" incidencia"+(info.total===1?"":"s")+(incidencias.revisor&&info.pendientes?" · "+info.pendientes+" pendiente"+(info.pendientes===1?"":"s"):"")):"Sin incidencias";
   slot.innerHTML='<button type="button" class="cc-inc-button'+(info.total?" cc-inc-button--con":"")+'"><span aria-hidden="true">⚠</span> <b>Incidencias</b> <small>'+esc(texto)+'</small><span aria-hidden="true">›</span></button>';
   slot.hidden=false;
   slot.querySelector("button").onclick=()=>abrirIncidencias("carga",load,info.fila);
  });
 }
 let articulo="";
 // Fotos de la carga: los contadores se actualizan en su sitio, sin repintar la pantalla.
 const textoFotos=load=>{
  const n=fotos.local(load).length,mal=fotos.pendientes(load).length;
  return "📷 "+(n?n+(n===1?" foto":" fotos"):"Fotos")+(mal?" · ⚠ "+mal+" sin guardar":"");
 };
 const textoFotoLinea=(load,index)=>{const n=fotos.deLinea(load,index).length;return n?"📷 "+n:"📷 Foto";};
 const botonFotos=load=>fotos&&admiteFotos(load)?'<button type="button" class="cc-fotos-boton" data-fotos>'+esc(textoFotos(load))+'</button>':"";
 function pintarFotos(){
  if(!fotos||disposed)return;
  let loads;try{loads=read();}catch{return;}
  const load=loads.find(l=>l.id===selected);
  if(load){
   root.querySelectorAll("[data-fotos]").forEach(b=>{b.textContent=textoFotos(load);});
   root.querySelectorAll("[data-foto-linea]").forEach(b=>{b.textContent=textoFotoLinea(load,Number(b.dataset.fotoLinea));});
  }
  root.querySelectorAll("[data-fotos-slot]").forEach(slot=>{
   const l=loads.find(x=>x.id===slot.dataset.fotosSlot),n=l?fotos.local(l).length:0;
   slot.hidden=!n;if(!n)return;
   slot.innerHTML='<button type="button" class="cc-inc-button">📷 <b>Fotos de la salida</b> <small>'+n+'</small><span aria-hidden="true">›</span></button>';
   slot.querySelector("button").onclick=()=>fotos.abrir(l,{soloVer:true});
  });
 }
 // Correo con las cargas del día y sus fotos. Con completo=true consulta también la revisión y los errores ya
 // corregidos; si no hay conexión falla, para no enviar «sin incidencias» sin saberlo.
 function datosCorreo(codigo,completo=false){
  const load=read().find(l=>l.id===codigo);
  if(!load)return {};
  const base={matricula:matriculaDe(load),fecha:diaDeCarga(load),destino:operatingP3Route(load)||"",preparador:String(filaPreparacion(filasPrep,load)?.operario_nombre||"").trim()};
  if(!completo)return base;
  return (async()=>{
   await errores?.descargar(load);
   const {review}=getReview(storage,scope,load),registrados=mapaErrores(load);
   const incidencias=load.products.map((p,index)=>{
    const linea=review.lines[index],err=registrados.get(index),abierta=linea?.status==="incident";
    if(!abierta&&(!err||err.anulado))return "";
    return (p.description||p.sku||"Artículo")+": pedido "+p.qty+" "+(p.unit||"")+", encontrado "+(abierta?linea.actualQty:Number(err.cantidad_encontrada))+(abierta?"":" (corregido)")+(linea?.note?". "+linea.note:"");
   }).filter(Boolean);
   const s=reviewSummary(review,load);
   return {...base,incidencias,revision:{cerrada:Boolean(review.closedAt),hechas:s.checked,total:s.total}};
  })();
 }
 // Todas las cargas de cada día, de Coruña y de Ferrol, y el último día trabajado.
 async function diasCorreo(){
  // Recién abierta la pantalla puede no haber llegado aún la lista del servidor.
  if(servidor&&!cargasSrv.length){const lista=await servidor();if(Array.isArray(lista))cargasSrv=lista;}
  if(preparacion){const filas=await preparacion();if(Array.isArray(filas))filasPrep=filas;}
  const loads=read().sort((a,b)=>String(operatingP3Route(a)||"").localeCompare(String(operatingP3Route(b)||""))||String(a.id).localeCompare(String(b.id)));
  return diasDeCargas(loads,load=>{
   const estado=filaPreparacion(filasPrep,load)?.estado;
   if(estado&&estado!=="sin_iniciar")return true;
   const {review}=getReview(storage,scope,load);
   return Boolean(review.closedAt)||reviewSummary(review,load).checked>0;
  });
 }
 // Antes del correo: lo último marcado en otros aparatos, por tandas para no pasar del máximo del servidor.
 async function actualizarParaCorreo(codigos){
  if(preparacion){const filas=await preparacion();if(Array.isArray(filas))filasPrep=filas;}
  const loads=read().filter(l=>codigos.includes(l.id));
  if(verificacion)for(let i=0;i<loads.length;i+=10)await verificacion.descargar(loads.slice(i,i+10));
 }
 // Lista de incidencias: qué cargas tienen fotos. Como mucho una consulta cada 30 s por lista.
 let fotosClave="",fotosEn=0;
 function contarFotos(loads){
  const codigos=loads.filter(admiteFotos).map(l=>l.id),clave=codigos.join();
  if(!codigos.length||clave===fotosClave&&Date.now()-fotosEn<30000)return;
  fotosClave=clave;fotosEn=Date.now();
  fotos.descargar(codigos).catch(()=>{fotosClave="";});
 }
 if(fotos){fotos.onCambio=pintarFotos;void fotos.limpiar();}
 // Errores de preparación de la carga abierta (servidor + lo pendiente de enviar).
 const mapaErrores=load=>errores?errores.local(load):new Map();
 async function cargarErrores(load){
  if(!errores||!load)return;
  try{await errores.descargar(load);if(selected===load.id&&tranquilo())render();}catch{}
 }
 let selected=null,filter="all",query="",undo=null,undoTimer=null,resizeObserver=null,disposed=false;
 let viewMode="list",oneCursor=null,oneLockUntil=0,finalReviewOpen=false,openMenu=null;
 try{viewMode=storage.getItem(MODE_KEY)==="single"?"single":"list";}catch{}
 const exitTimers=new Set(),manuallyCollapsed=new Set(),manuallyExpanded=new Set(),previousPending=new Map();

 // Solo clicks breves sin desplazamiento. Nada de touchstart: el scroll no confirma.
 const pointerGestures=new Map(),pointerVerdicts=new WeakMap();
 const guardedButtons="button[data-toggle],button[data-single-ok],button[data-incident],button[data-single-incident],button[data-one-nav],button[data-history-revert],button[data-final-edit],button[data-final-ok],button[data-final-close],button[data-load]";
 const gestureTarget=e=>e.target?.closest?.(guardedButtons);
 function gestureDown(e){
  const button=gestureTarget(e);
  if(!button||!root.contains(button))return;
  pointerGestures.set(e.pointerId,{button,x:e.clientX,y:e.clientY,start:performance.now(),moved:false});
 }
 function gestureMove(e){
  const touch=pointerGestures.get(e.pointerId);
  if(touch&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>8)touch.moved=true;
 }
 function gestureEnd(e){
  const touch=pointerGestures.get(e.pointerId);if(!touch)return;
  pointerGestures.delete(e.pointerId);
  if(Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>8)touch.moved=true;
  pointerVerdicts.set(touch.button,!touch.moved&&performance.now()-touch.start<=600);
 }
 function gestureCancel(e){
  const touch=pointerGestures.get(e.pointerId);if(!touch)return;
  pointerGestures.delete(e.pointerId);pointerVerdicts.set(touch.button,false);
 }
 function isShortClick(event){
  const button=event.currentTarget;
  // El dictamen del gesto tiene prioridad incluso si Safari emite click con detail=0.
  if(pointerVerdicts.has(button)){
   const accepted=pointerVerdicts.get(button)===true;
   pointerVerdicts.delete(button);
   return accepted;
  }
  // Sin gesto táctil previo: solo teclado o tecnologías de asistencia.
  return event.detail===0;
 }
 root.addEventListener("pointerdown",gestureDown,{passive:true});
 root.addEventListener("pointermove",gestureMove,{passive:true});
 root.addEventListener("pointerup",gestureEnd,{passive:true});
 root.addEventListener("pointercancel",gestureCancel,{passive:true});

 function syncMenus(){
  root.querySelectorAll("[data-cc-menu]").forEach(menu=>{
   const active=menu.dataset.ccMenu===openMenu;
   menu.querySelector(".cc-menu-popup").hidden=!active;
   menu.querySelector("[data-menu-toggle]").setAttribute("aria-expanded",String(active));
  });
 }
 function closeMenu(restoreFocus=false){
  const previous=openMenu;openMenu=null;syncMenus();
  if(restoreFocus&&previous)root.querySelector('[data-menu-toggle="'+previous+'"]')?.focus({preventScroll:true});
 }
 function handleOutsidePointer(event){
  if(openMenu&&!event.target.closest?.("#controlChecklistView .cc-menu"))closeMenu();
 }
 function handleMenuFocus(event){
  if(openMenu&&!event.target.closest?.("#controlChecklistView .cc-menu"))closeMenu();
 }
 function handleMenuKeydown(event){
  if(!openMenu)return;
  if(event.key==="Escape"){event.preventDefault();closeMenu(true);return;}
  if(!["ArrowDown","ArrowUp","Home","End"].includes(event.key))return;
  const panel=event.target.closest?.('[role="menu"]');
  if(!panel)return;
  const choices=[...panel.querySelectorAll("button:not(:disabled)")];
  if(!choices.length)return;
  event.preventDefault();
  const at=choices.indexOf(event.target);
  const next=event.key==="Home"?0:event.key==="End"?choices.length-1:
   (at+(event.key==="ArrowDown"?1:-1)+choices.length)%choices.length;
  choices[next].focus({preventScroll:true});
 }
 document.addEventListener("pointerdown",handleOutsidePointer,{passive:true});
 document.addEventListener("focusin",handleMenuFocus);
 root.addEventListener("keydown",handleMenuKeydown);

 // Cargas publicadas en el servidor (cualquier móvil las ve aunque no haya abierto el panel).
 let cargasSrv=[],cargandoSrv=false;
 // Las cargas antiguas del aparato están en su archivo (src/almacen-cargas.mjs).
 const locales=()=>{const aMano=readLoads(storage,scope),ids=new Set(aMano.map(r=>r.id));return [...aMano,...archivadas.filter(r=>r?.id&&Array.isArray(r.products)&&!ids.has(r.id))];};
 const read=()=>servidor?combinarCargas(locales(),cargasSrv):locales();
 // Al terminar de leer cabeceras de los PDF del servidor se vuelve a pintar la lista.
 if(servidor)servidor.onCambio=()=>{if(!disposed)cargarServidor();};
 async function cargarServidor(){
  if(!servidor||cargandoSrv||disposed)return;
  cargandoSrv=true;
  try{const lista=await servidor();if(Array.isArray(lista)){cargasSrv=lista;if(!selected&&!incSub&&!disposed&&document.activeElement?.id!=="ccSearch")render();}}catch{}
  finally{cargandoSrv=false;}
 }
 // Descripción en una línea: reduce la letra hasta que quepa (mínimo --cc-desc-min);
 // si aun así no cabe (nombres muy largos), pasa a dos líneas para no esconder datos.
 function ajustarDescripciones(){
  const rango=document.createRange();
  // Ancho real del texto (con decimales) frente al hueco disponible.
  const sobra=el=>{rango.selectNodeContents(el);return rango.getBoundingClientRect().width>el.getBoundingClientRect().width;};
  for(const el of root.querySelectorAll(".cc-linea .cc-description")){
   el.style.fontSize="";el.classList.remove("cc-desc-larga");
   const css=getComputedStyle(el);
   let size=parseFloat(css.fontSize);
   const min=parseFloat(css.getPropertyValue("--cc-desc-min"))||12;
   while(sobra(el)&&size>min){size=Math.max(min,size-.5);el.style.fontSize=size+"px";}
   // Si ni con la letra mínima cabe, mejor dos líneas que cortar el nombre.
   if(sobra(el))el.classList.add("cc-desc-larga");
  }
 }
 let ajusteTimer=null;
 const alRedimensionar=()=>{clearTimeout(ajusteTimer);ajusteTimer=setTimeout(ajustarDescripciones,120);};
 globalThis.addEventListener?.("resize",alRedimensionar);
 // La letra definitiva puede llegar después del primer pintado: se reajusta al cargar.
 globalThis.document?.fonts?.ready?.then(()=>{if(!disposed)ajustarDescripciones();});
 const set=content=>{root.innerHTML=content;ajustarDescripciones();};
 function clearUndo(){
  if(undoTimer!==null)clearTimeout(undoTimer);
  undoTimer=null;undo=null;
 }
 function clearExits(){for(const t of exitTimers)clearTimeout(t);exitTimers.clear();}
 function resetDisplay(){clearUndo();clearExits();manuallyCollapsed.clear();manuallyExpanded.clear();previousPending.clear();oneCursor=null;oneLockUntil=0;openMenu=null;finalReviewOpen=false;}
 function updateStickyOffset(){
  if(!FEATURES.sticky)return;
  const topbar=document.querySelector(".topbar");
  root.style.setProperty("--cc-sticky-top",Math.ceil(topbar?.getBoundingClientRect().height||74)+"px");
 }
 if(typeof ResizeObserver!=="undefined"){
  const topbar=document.querySelector(".topbar");
  if(topbar){resizeObserver=new ResizeObserver(updateStickyOffset);resizeObserver.observe(topbar);}
 }
 function message(error){
  const el=root.querySelector("#ccMessage");
  if(el){el.textContent=String(error?.message||error);el.classList.add("error");}
 }
 function apply(load,index,status,quantity=null,note="",animate=false,detalle=null){
  try{
   const actual=getReview(storage,scope,load);
   if(actual.stale)throw Error("La hoja de origen ha cambiado.");
   const before=actual.review.lines[index]||null;
   const next=markLine(actual.review,load,index,status,quantity,note);
   saveReview(storage,scope,next);
   verificacion?.marcar(load,index,status,quantity,note,next.updatedAt);
   // Registro de errores: una incidencia queda registrada aunque luego se corrija (ok).
   // Volver a «pendiente» desde una incidencia (deshacer) la anula: fue un toque por error.
   if(errores){
    if(status==="incident"){
     const previo=errores.local(load).get(index);
     errores.registrar(load,index,load.products[index],{cantidad:quantity,nota:note,tipo:detalle?.tipo||(previo&&!previo.anulado&&!["falta","sobra"].includes(previo.tipo)?previo.tipo:""),motivo:detalle?detalle.motivo:(previo?.motivo||"")});
    }else if(status==="pending"&&before?.status==="incident")errores.anular(load,index);
   }
   if(FEATURES.pending&&status==="ok"){
    clearUndo();
    undo={loadId:load.id,index,from:before?.status||"pending",quantity:before?.actualQty??null,note:before?.note||""};
    undoTimer=setTimeout(()=>{
     undo=null;undoTimer=null;
     root.querySelector(".cc-toast")?.remove();
    },4000);
   }else if(undo?.index===index&&undo?.loadId===load.id){clearUndo();}
   if(FEATURES.pending&&animate&&status==="ok"&&filter==="pending"&&!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches){
    const row=root.querySelector('[data-line-index="'+index+'"]');
    if(row){row.classList.add("cc-exit");row.querySelectorAll("button").forEach(button=>button.disabled=true);}
    const token=setTimeout(()=>{exitTimers.delete(token);render();},155);
    exitTimers.add(token);
   }else render();
  }catch(error){message(error);}
 }

 // Leer únicamente las últimas cinco acciones YA GUARDADAS por el contrato v1.
 // Un historial antiguo nunca debe sobrescribir otra intervención posterior.
 function historyActions(review){
  const audit=Array.isArray(review.audit)?review.audit:[];
  return audit.map((action,index)=>({action,index}))
   .filter(({action})=>Number.isInteger(action?.line)&&["ok","incident","pending"].includes(action.to))
   .slice(-5).reverse();
 }
 function previousState(review,auditIndex){
  const audit=Array.isArray(review.audit)?review.audit:[];
  const action=audit[auditIndex];
  if(!action||!Number.isInteger(action.line))return null;
  let preceding=null;
  for(let i=auditIndex-1;i>=0;i--){
   if(audit[i]?.line===action.line){preceding=audit[i];break;}
  }
  const status=preceding?.to||"pending";
  if(status!==(action.from||"pending"))return null;
  if(status==="incident"&&(!Number.isFinite(preceding?.actualQty)))return null;
  return {status,quantity:status==="incident"?preceding.actualQty:null,
   note:status==="incident"?preceding.note||"":""};
 }
 function canRevertHistory(review,index){
  if(review.closedAt)return false;
  const audit=Array.isArray(review.audit)?review.audit:[];
  const action=audit[index],prior=previousState(review,index);
  if(!action||!prior)return false;
  if(audit.slice(index+1).some(other=>other?.line===action.line))return false;
  const current=review.lines[action.line];
  if((current?.status||"pending")!==action.to)return false;
  if(action.to==="incident"&&(
   current?.actualQty!==action.actualQty||(current?.note||"")!==(action.note||"")
  ))return false;
  return true;
 }
 function renderHistory(load,review,allowed){
  const entries=historyActions(review);
  if(!entries.length)return '<section class="cc-history-panel" aria-label="Últimas acciones"><p class="muted">Todavía no hay comprobaciones registradas.</p></section>';
  const names={ok:"Correcto",incident:"Incidencia",pending:"Pendiente"};
  return '<section class="cc-history-panel" aria-label="Últimas cinco acciones">'+
   '<h3>Últimas cinco acciones</h3><p class="cc-history-hint">Solo se puede revertir la acción más reciente de cada artículo, mientras la revisión permanezca abierta.</p>'+
   entries.map(({action,index})=>{
    const p=load.products[action.line]||{};
    const valid=allowed&&canRevertHistory(review,index);
    const time=Number.isFinite(Date.parse(action.at||""))?new Date(action.at).toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"}):"Hora no disponible";
    return '<div class="cc-history-entry"><span class="cc-history-label"><b>'+esc(nombreDe(p)||p.sku||"Artículo")+'</b>'+
     '<small>'+esc(time)+' · '+esc(names[action.from]||"Pendiente")+' → '+esc(names[action.to]||"Pendiente")+'</small></span>'+
     '<button type="button" data-history-revert="'+index+'" '+(valid?"":'disabled title="La acción ya no es la última de este artículo, no es recuperable o la revisión está cerrada"')+
     '>Revertir</button></div>';
   }).join("")+'</section>';
 }
 function revertHistory(load,auditIndex,expected){
  if(!Number.isInteger(auditIndex)||!expected)return;
  const current=getReview(storage,scope,load);
  if(current.stale||!verificationAllowed(load)||current.review.closedAt){message("Esta revisión no permite correcciones.");return;}
  const action=current.review.audit?.[auditIndex];
  if(!action||action!==expected&&JSON.stringify(action)!==JSON.stringify(expected)||!canRevertHistory(current.review,auditIndex)){
   message("La comprobación ha cambiado. Actualiza el historial antes de corregir.");return;
  }
  const prior=previousState(current.review,auditIndex);
  if(!prior){message("No se puede recuperar el estado anterior con seguridad.");return;}
  const name=nombreDe(load.products[action.line])||"este artículo";
  if(!confirm('¿Revertir la última acción de '+name+' al estado '+({ok:"Correcto",incident:"Incidencia",pending:"Pendiente"}[prior.status])+'?'))return;
  // Confirmación humana: volver a leer y verificar tras el diálogo.
  const fresh=getReview(storage,scope,load);
  if(fresh.stale||fresh.review.closedAt||JSON.stringify(fresh.review.audit?.[auditIndex])!==JSON.stringify(expected)||!canRevertHistory(fresh.review,auditIndex)){
   message("Hay cambios más recientes. No se ha modificado el artículo.");return;
  }
  apply(load,action.line,prior.status,prior.quantity,prior.note);
 }

 function buildRow(load,review,product,index,allowed,conDatos=false){
  const state=statusOf(review,index);
  if(filter!=="all"&&state!==filter)return "";
  const enabled=allowed&&!review.closedAt;
  const checked=state==="ok",incident=state==="incident";
  const description=nombreDe(product)||"Sin descripción";
  const quantity=String(product.qty??"—")+(product.unit?" "+String(product.unit):"");
  const attrs=enabled?"":" disabled";
  const err=mapaErrores(load).get(index);
  const fotoLinea=fotos&&admiteFotos(load)&&(incident||(err&&!err.anulado))?' <button type="button" class="cc-foto-linea" data-foto-linea="'+index+'" aria-label="Foto de '+esc(product.sku||description)+'">'+esc(textoFotoLinea(load,index))+'</button>':"";
  const note=incident?'<div class="cc-incident-note">Comprobado: '+esc(review.lines[index]?.actualQty)+
   (err&&!err.anulado?" · "+esc(textoError(err)):"")+
   (review.lines[index]?.note?" · "+esc(review.lines[index].note):"")+fotoLinea+'</div>'
   :(err&&!err.anulado?'<div class="cc-incident-note cc-error-corregido">Error corregido · '+esc(textoError(err))+fotoLinea+'</div>':"");
  // En LISTA se destaca el producto que debe verificarse: sin ubicación ni código visual.
  // Los campos originales se conservan en la carga y en el modo UNO A UNO.
  // Tocar la descripción abre la ficha del artículo (ubicaciones y existencias), si está disponible.
  const ficha=fichaArticulo&&product.sku;
  const details='<div class="cc-item-details">'+
   (ficha?'<button type="button" class="cc-product cc-ficha-open" data-ficha="'+index+'" aria-label="Ver ficha de '+esc(product.sku)+'"><span class="cc-description">'+esc(description)+'</span></button>'
    :'<span class="cc-product"><span class="cc-description">'+esc(description)+'</span></span>')+
   (conDatos?'<span class="cc-search-meta">'+esc([product.sku,product.location].filter(Boolean).join(" · "))+'</span>':"")+
   '</div>';
  // El botón de cantidad reutiliza data-toggle y el guardado local existente.
  const confirm='<button type="button" class="cc-quantity-action" data-toggle="'+index+
   '" aria-pressed="'+(checked?"true":"false")+'" aria-label="'+
   esc((checked?"Deshacer correcto: ":"Marcar correcto: ")+(product.sku||description)+" · "+quantity)+'"'+attrs+'>'+
   (checked?'<span class="cc-qty-check" aria-hidden="true">✓</span>':"")+
   '<span class="cc-qty-label">'+esc(quantity)+'</span></button>';
  const incidentButton='<button type="button" class="cc-incident-action" data-incident="'+index+
   '" title="Registrar incidencia" aria-label="Incidencia de '+esc(product.sku||description)+'"'+attrs+'>'+
   '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3ZM12 9v4M12 17h.01"/></svg>'+
   '<span>Incidencia</span></button>';
  // Una sola línea por artículo: incidencia (icono) · descripción · cantidad.
  // La letra de la descripción se ajusta al ancho de cada pantalla (ajustarDescripciones).
  return '<div class="cc-row cc-state-'+esc(state)+'" data-line-index="'+index+'">'+
   '<div class="cc-row-main cc-linea">'+incidentButton+details+confirm+'</div>'+note+'</div>';
 }

 function buildOneByOne(load,review,summary,allowed,toast){
  const items=load.products.map((product,index)=>({product,index}))
   .filter(({index})=>filter==="all"||statusOf(review,index)===filter);
  if(summary.pending===0){
   return '<section class="cc-single-summary"><strong>Revisión completada</strong>'+
    '<p>'+summary.total+' artículos comprobados · '+summary.incidents+' incidencias.</p>'+
    '<button type="button" data-mode="list" class="cc-one-return">Volver a la lista</button>'+
     '<button type="button" data-final-open class="cc-one-return">Revisión final</button></section>'+
    (toast?'<div class="cc-single-toast-inline">'+toast+'</div>':"");
  }
  if(!items.length){
   return '<section class="cc-single-summary"><strong>Sin artículos en este filtro</strong>'+
    '<p>Elige otro filtro o vuelve a la lista.</p>'+
    '<button type="button" data-mode="list" class="cc-one-return">Volver a la lista</button></section>';
  }
  const position=oneCursor===null?0:items.findIndex(item=>item.index>=oneCursor);
  const active=items[position<0?0:position];
  oneCursor=active.index;
  const product=active.product,state=statusOf(review,active.index),checked=state==="ok";
  const quantity=String(product.qty??"—")+(product.unit?" "+String(product.unit):"");
  const disabled=allowed&&!review.closedAt?"":" disabled";
  return '<div class="cc-single-area">'+
   '<section class="cc-single-card cc-state-'+esc(state)+'" aria-label="Artículo '+(active.index+1)+'">'+
    '<div class="cc-single-position">Artículo '+(items.findIndex(item=>item.index===active.index)+1)+' de '+items.length+'</div>'+
    // 17/12 Jose: primero la cantidad; luego la descripción (grande) y, secundarios, ubicación y código.
    '<div class="cc-single-quantity">'+esc(quantity)+'</div>'+
    '<div class="cc-single-description">'+esc(nombreDe(product)||"Sin descripción")+'</div>'+
    '<div class="cc-single-secondary"><span class="cc-single-location">'+esc(product.location||"SIN UBICACIÓN")+'</span>'+
     (product.sku?' <span class="cc-single-sku">'+esc(product.sku)+'</span>':"")+'</div>'+
    (fichaArticulo&&product.sku?'<button type="button" class="cc-single-ficha" data-ficha="'+active.index+'">Ver ubicaciones y existencias</button>':"")+'</section>'+
   '<div class="cc-single-nav">'+
    '<button type="button" data-one-nav="prev">← Anterior</button>'+
    '<button type="button" data-one-nav="next">Saltar →</button></div>'+
   '<div class="cc-single-dock">'+toast+
    '<div class="cc-single-actions">'+
     '<button type="button" class="cc-single-primary" data-single-ok="'+active.index+
      '" aria-pressed="'+checked+'" aria-label="'+esc((checked?"Deshacer correcto de ":"Confirmar correcto de ")+(product.sku||product.description)+" · "+quantity)+'"'+disabled+'>'+
      '<span>'+(checked?"Deshacer ✓":"✓ Correcto")+'</span><strong>'+esc(quantity)+'</strong></button>'+
     '<button type="button" class="cc-single-incident" data-single-incident="'+active.index+
      '" aria-label="Incidencia de '+esc(product.sku||product.description)+'"'+disabled+'>!<small>Incidencia</small></button>'+
    '</div></div></div>';
 }
 function requestIncident(load,index,advance=false){
  const product=load.products[index];
  if(errores){
   const actual=getReview(storage,scope,load).review.lines[index];
   const previo=errores.local(load).get(index);
   void pedirIncidencia({...product,description:nombreDe(product)},actual?.status==="incident"?{cantidad:actual.actualQty,nota:actual.note,tipo:previo?.tipo,motivo:previo?.motivo}:null,
    fotos&&admiteFotos(load)?{alHacerFoto:()=>fotos.hacerFoto(load,index)}:{}).then(r=>{
    if(!r||disposed||selected!==load.id)return;
    if(advance){oneCursor=index+1;oneLockUntil=performance.now()+400;}
    apply(load,index,"incident",r.cantidad,r.nota,false,{tipo:r.tipo,motivo:r.motivo});
   });
   return;
  }
  const raw=prompt("Cantidad comprobada para "+product.sku+" (esperada "+product.qty+"):");
  if(raw===null)return;
  const normalized=raw.trim().replace(",",".");
  if(!/^\d+(?:\.\d+)?$/.test(normalized)){message("Introduce una cantidad válida");return;}
  const note=prompt("Observaciones (opcional):")??"";
  if(advance){oneCursor=index+1;oneLockUntil=performance.now()+400;}
  apply(load,index,"incident",Number(normalized),note);
 }


 function renderFinalReview(load,review,summary,allowed){
  const incidents=load.products.map((product,index)=>({product,index,record:review.lines[index]}))
   .filter(({record})=>record?.status==="incident");
  const good=summary.checked-summary.incidents;
  const editable=allowed&&!review.closedAt;
  const notices=summary.pending
   ?'<p class="cc-final-warning" role="status">Quedan '+summary.pending+' artículos pendientes. No es posible cerrar hasta comprobarlos.</p>'
   :incidents.length
    ?'<p class="cc-final-warning">Revisa las incidencias y acepta expresamente su existencia antes de cerrar.</p>'
    :'<p class="cc-final-ok">No hay pendientes ni incidencias. Revisión preparada para cerrar.</p>';
  const detail=incidents.map(({product,index,record})=>
   '<article class="cc-final-incident"><div class="cc-final-incident-text">'+
   '<strong>'+esc(nombreDe(product)||product.sku||"Artículo")+'</strong>'+
   '<small>Esperado: '+esc(product.qty)+" "+esc(product.unit||"")+' · Comprobado: '+esc(record.actualQty)+'</small>'+
   (record.note?'<p>'+esc(record.note)+'</p>':"")+'</div>'+
   (editable?'<div class="cc-final-incident-actions">'+
    '<button type="button" data-final-edit="'+index+'">Editar incidencia</button>'+
    '<button type="button" data-final-ok="'+index+'">Marcar correcto</button></div>':"")+
   '</article>'
  ).join("");
  const registrados=[...mapaErrores(load).entries()].filter(([,e])=>!e.anulado).sort((a,b)=>a[0]-b[0]);
  const listaErrores=errores?'<h4>Errores de preparación registrados</h4>'+(registrados.length?registrados.map(([index,e])=>
   '<article class="cc-final-incident"><div class="cc-final-incident-text"><strong>'+esc(nombreDe(load.products[index])||load.products[index]?.sku||"Artículo")+'</strong>'+
   '<small>'+esc(textoError(e))+(review.lines[index]?.status==="ok"?" · corregido":"")+'</small></div>'+
   (editable?'<div class="cc-final-incident-actions"><button type="button" data-final-anular="'+index+'">Anular (marcado por error)</button></div>':"")+'</article>').join("")
   :'<p class="cc-final-no-incidents">Ningún error registrado en esta carga.</p>'):"";
  return '<section class="cc-final-review" aria-label="Revisión final de la carga">'+
   '<h3>Revisión final · '+esc(load.id)+'</h3>'+
   '<div class="cc-final-metrics">'+
    '<span><b>'+good+'</b> correctos</span><span><b>'+summary.incidents+'</b> incidencias</span>'+
    '<span><b>'+summary.pending+'</b> pendientes</span></div>'+notices+
   (incidents.length?'<h4>Incidencias registradas</h4>'+detail:
    '<p class="cc-final-no-incidents">Sin incidencias registradas.</p>')+listaErrores+
   (fotos&&admiteFotos(load)?'<h4>Fotos de la carga</h4>'+botonFotos(load):"")+
   '<div class="cc-final-actions">'+
    '<button type="button" data-final-back>Volver a la comprobación</button>'+
    (summary.pending?'<button type="button" data-final-pending>Ir a pendientes</button>':"")+
    (editable?'<button type="button" class="cc-final-close" data-final-close '+(summary.pending?'disabled':"")+
     '>Cerrar revisión'+(summary.incidents?' aceptando incidencias':"")+'</button>':"")+
   '</div>'+
   (review.closedAt?'<p class="cc-final-ok">Revisión cerrada el '+esc(new Date(review.closedAt).toLocaleString("es-ES"))+'.</p>':"")+
   '</section>';
 }

 function volverALista(){selected=null;resetDisplay();render();void cargarPreparacion();}

 function render(){
  if(disposed||incSub)return;
  try{
   const loads=read();
   // Pestaña «Incidencias de cargas»: cargas con fecha de hoy (vuelven del reparto).
   // Pestaña «Verificación de cargas»: cargas del día de trabajo (cambia a las 12:00).
   const reparto=Boolean(incidencias)&&modo==="reparto";
   const diaPrep=diaDeTrabajo(new Date(),loads),dia=reparto?fechaHoy():diaPrep;
   const delDia=loads.filter(load=>esDelDia(load,dia));
   const delDestino=load=>operatingP3Route(load)===destino;
   const visibles=(verTodas?loads:delDia).filter(delDestino);
   root.classList.toggle("cc-active",Boolean(selected));
   root.classList.toggle("cc-mode-single",Boolean(selected)&&viewMode==="single");
   root.closest("#controlChecklistView")?.classList.toggle("cc-detail-open",Boolean(selected));
   if(!selected){
    const fechaDia=dia.split("-").reverse().join("/");
    const fechaPrep=diaPrep.split("-").reverse().join("/"),fechaRep=fechaHoy().split("-").reverse().join("/");
    set((incidencias?'<div class="cc-destino cc-modo" role="tablist" aria-label="Control de cargas">'+
      '<button type="button" role="tab" data-modo="preparacion" aria-selected="'+(!reparto)+'" aria-pressed="'+(!reparto)+'">Verificación de cargas<small>'+esc(fechaPrep)+'</small></button>'+
      '<button type="button" role="tab" data-modo="reparto" aria-selected="'+reparto+'" aria-pressed="'+reparto+'">Incidencias de cargas<small>'+esc(fechaRep)+'</small></button></div>':"")+
     '<div class="line"><h2>'+(verTodas?'Todas las cargas ('+loads.length+')':(reparto?'Incidencias · cargas del ':'Cargas del ')+esc(fechaDia)+' ('+delDia.length+')')+'</h2><button type="button" id="ccRefresh" class="secondary">Actualizar</button></div>'+
     '<p class="muted">'+(servidor?'Origen: cargas publicadas en el servidor y hojas de este dispositivo.':'Origen: hojas ya importadas en Preparación · PRUEBA_3, en este dispositivo.')+(verTodas?'':reparto?' Cargas con fecha de hoy: las controladas llevan el botón «Incidencias».':' Se muestran solo las cargas del día de trabajo.')+'</p>'+
     '<div class="cc-destino" role="group" aria-label="Filtrar por destino">'+["CORUÑA","FERROL"].map(d=>
      '<button type="button" data-destino="'+d+'" aria-pressed="'+(destino===d)+'">'+(d==="CORUÑA"?"Coruña":"Ferrol")+' ('+(verTodas?loads:delDia).filter(l=>operatingP3Route(l)===d).length+')</button>').join("")+'</div>'+
     '<button type="button" id="ccVerTodas" class="secondary full">'+(verTodas?'Ver solo las cargas del '+esc(fechaDia):'Ver todas las cargas ('+loads.length+')')+'</button>'+
     (!visibles.length?'<p class="muted">No hay cargas de '+(destino==="CORUÑA"?"Coruña":"Ferrol")+(verTodas?'':' para el '+esc(fechaDia))+'.</p>':"")+
     (incidencias?'<p id="ccIncAviso" class="muted" role="status"></p>'+(incidencias.revisor?'<button type="button" id="ccIncResumen" class="secondary full">⚠ Resumen de incidencias</button>':""):"")+
     (fotos?'<button type="button" id="ccCorreo" class="secondary full">✉ Enviar cargas por correo</button>':"")+
     '<label>Buscar carga<input id="ccSearch" type="search" placeholder="LP, ruta o matrícula" value="'+esc(query)+'"></label>'+
     '<div class="cc-load-list">'+ordenarPorEstado(visibles.filter(load=>(load.id+" "+(load.route||"")+" "+(load.plate||load.matricula||"")).toLocaleLowerCase("es-ES").includes(query.toLocaleLowerCase("es-ES"))),load=>{
      const {review}=getReview(storage,scope,load);
      return estadoTarjeta(estadoTarjetaVerificacion(review,reviewSummary(review,load)),filaPreparacion(filasPrep,load));
     }).map(load=>{
      const {review,stale}=getReview(storage,scope,load),summary=reviewSummary(review,load);
      const fila=filaPreparacion(filasPrep,load);
      const state=estadoTarjeta(estadoTarjetaVerificacion(review,summary),fila);
      const quien=fila?.operario_nombre?String(fila.operario_nombre):"";
      const label={"pendiente":"Pendiente","iniciada":"Iniciada","controlada":"Controlada","en-proceso":"En proceso","finalizada":"Finalizada"}[state];
      const symbol={"pendiente":"◷","iniciada":"▶","controlada":"✓","en-proceso":"↻","finalizada":"✓"}[state];
      const plate=matriculaDe(load);
      // En «Incidencias de cargas» la tarjeta no abre la verificación: solo se usa el botón «Incidencias».
      return (reparto?'<div class="cc-load-card cc-load-card--solo cc-load-card--'+state+'" data-state="'+state+'" role="group" aria-label="'+esc("Carga "+load.id+"; matrícula "+(plate||"no indicada")+"; "+label)+'">':'<button type="button" class="cc-load-card cc-load-card--'+state+'" data-state="'+state+'" data-load="'+esc(load.id)+
       '" aria-label="'+esc("Abrir carga "+load.id+"; matrícula "+(plate||"no indicada")+"; "+label+(quien?" por "+quien:"")+"; "+summary.checked+" de "+summary.total+" comprobadas")+'">')+
       '<span class="cc-load-main"><strong class="cc-load-id">'+esc(load.id)+'</strong>'+
        '<span class="cc-load-plate"><small>MATRÍCULA</small><strong>'+esc(plate||"Sin matrícula")+'</strong></span>'+
        // 17/12 Jose: las observaciones de la hoja, debajo de la matrícula.
        (datosReparto(load).observaciones?'<span class="cc-load-obs">'+esc(datosReparto(load).observaciones)+'</span>':"")+'</span>'+
       '<span class="cc-load-info"><span class="cc-load-state"><span aria-hidden="true">'+symbol+'</span> '+label+'</span>'+
        (quien?'<span class="cc-load-operario">'+esc(quien)+'</span>':"")+
        (datosReparto(load).repartidor?'<span class="cc-load-repartidor">'+esc(datosReparto(load).repartidor)+'</span>':"")+
        '<span class="cc-load-route">'+esc(operatingP3Route(load)||load.route||load.ruta||"Sin destino")+'</span>'+
        '<span class="cc-load-progress">'+summary.checked+'/'+summary.total+'</span>'+
        (stale?'<span class="cc-load-warning">Hoja modificada · revisar</span>':"")+'</span>'+
       (reparto?'</div>':'<span class="cc-load-arrow" aria-hidden="true">›</span></button>')+
       (incidencias?'<div class="cc-inc-slot" data-inc-slot="'+esc(load.id)+'" hidden></div>':"")+
       (fotos&&reparto&&admiteFotos(load)?'<div class="cc-inc-slot" data-fotos-slot="'+esc(load.id)+'" hidden></div>':"");
     }).join("")+'</div>');
    if(incidencias){
     root.querySelector("#ccIncResumen")?.addEventListener("click",()=>abrirIncidencias("resumen"));
     void decorarIncidencias(loads,++incSerial);
    }
    if(fotos&&reparto){pintarFotos();contarFotos(visibles);}
    root.querySelector("#ccRefresh").onclick=()=>{render();void cargarServidor();void cargarPreparacion();void sincronizar();void cargarNombres();};
    root.querySelector("#ccCorreo")?.addEventListener("click",()=>abrirCorreoFotos({fotos,datosDe:datosCorreo,actualizar:actualizarParaCorreo,diasDe:diasCorreo}));
    root.querySelector("#ccVerTodas").onclick=()=>{verTodas=!verTodas;render();};
    root.querySelectorAll("[data-modo]").forEach(b=>b.onclick=()=>{modo=b.dataset.modo;verTodas=false;render();});
    root.querySelectorAll("[data-destino]").forEach(b=>b.onclick=()=>{destino=b.dataset.destino;render();});
    root.querySelector("#ccSearch").oninput=event=>{
     query=event.target.value;render();
     const input=root.querySelector("#ccSearch");
     input.focus();input.setSelectionRange(query.length,query.length);
    };
    root.querySelectorAll("[data-load]").forEach(button=>button.onclick=event=>{
     if(!isShortClick(event))return;
     const id=button.dataset.load;
     const abrir=()=>{articulo="";selected=id;filter=FEATURES.pending?"pending":"all";resetDisplay();render();void sincronizar();void cargarErrores(loads.find(item=>item.id===id));fotos?.descargar(id).catch(()=>{});};
     const load=loads.find(item=>item.id===id);
     if(!iniciarEnPanel||!load||button.dataset.state!=="pendiente"){abrir();return;}
     button.disabled=true;
     Promise.resolve(iniciarEnPanel(load,filaPreparacion(filasPrep,load),filasPrep))
      .then(ok=>{if(disposed)return;if(ok){abrir();void cargarPreparacion();}else button.disabled=false;})
      .catch(error=>{button.disabled=false;alert("No se ha podido iniciar en el panel: "+String(error?.message||error));});
    });
    return;
   }
   const load=loads.find(item=>item.id===selected);
   if(!load){selected=null;resetDisplay();render();return;}
   const {review,stale}=getReview(storage,scope,load),summary=reviewSummary(review,load);
   // 17/12 Jose: para verificar en Control de Cargas el preparador es obligatorio.
   const preparador=String(filaPreparacion(filasPrep,load)?.operario_nombre||"").trim();
   const faltaPrep=Boolean(errores)&&sincronizable(load)&&!review.closedAt&&!preparador;
   const allowed=verificationAllowed(load)&&!stale&&!faltaPrep;
   const avisoPrep=faltaPrep?'<div class="cc-sin-prep" role="alert"><p>'+(prepCargada?'Para verificar esta carga hay que elegir el preparador.':'Comprobando el preparador de la carga…')+'</p>'+
    (prepCargada&&elegirPreparador?'<button type="button" data-elegir-prep>👷 Elegir preparador</button>':"")+'</div>':"";
   const cambio=review.hojaCambiada&&!review.closedAt?review.hojaCambiada:null;
   const warning=stale
    ?"La hoja de origen ha cambiado. Esta revisión queda bloqueada para evitar validar cantidades anteriores."
    :!verificationAllowed(load)
     ?"La extracción de PRUEBA_3 no está verificada. Revisa la hoja original antes de continuar."
     :cambio&&(cambio.descartadas||cambio.estabaCerrada)
      ?"La hoja se ha vuelto a subir con cambios. Se verifica con la hoja nueva: "+(cambio.conservadas?cambio.conservadas+" líneas que no cambian siguen comprobadas":"no se ha conservado ninguna línea")+(cambio.descartadas?" y "+cambio.descartadas+" vuelven a pendiente":"")+".":"";
   const groups=new Map();
   load.products.forEach((product,index)=>{
    const key=FEATURES.groups?aisleOf(product):"ARTÍCULOS";
    if(!groups.has(key))groups.set(key,{key,items:[],pending:0,incidents:0});
    const group=groups.get(key);
    group.items.push({product,index});
    const state=statusOf(review,index);
    if(state==="pending")group.pending++;
    if(state==="incident")group.incidents++;
   });
   const sections=[];
   for(const group of groups.values()){
    const prev=previousPending.get(group.key);
    if(FEATURES.groups&&prev>0&&group.pending===0){
     manuallyExpanded.delete(group.key);manuallyCollapsed.add(group.key);
    }
    if(FEATURES.groups&&prev===0&&group.pending>0)manuallyCollapsed.delete(group.key);
    previousPending.set(group.key,group.pending);
    if(FEATURES.groups&&filter==="pending"&&group.pending===0)continue;
    if(FEATURES.groups&&filter==="incident"&&group.incidents===0)continue;
    // La cabecera solo aporta valor cuando hay dos o más artículos VISIBLES en este filtro.
    const visibleItems=group.items.filter(({index})=>filter==="all"||statusOf(review,index)===filter);
    if(!visibleItems.length)continue;
    const showHeader=FEATURES.groups&&visibleItems.length>=2;
    const collapsed=showHeader&&(
     manuallyCollapsed.has(group.key)||
     (!manuallyExpanded.has(group.key)&&filter==="all"&&group.pending===0)
    );
    const header=showHeader
     ?'<button type="button" class="cc-aisle-head" data-group="'+esc(group.key)+'" aria-expanded="'+(!collapsed)+'">'+
       '<span>'+esc(group.key)+' · '+group.pending+' '+(group.pending===1?'pendiente':'pendientes')+'</span><span class="cc-chevron" aria-hidden="true">'+(collapsed?"▸":"▾")+'</span></button>'
     :"";
    const rows=collapsed?"":visibleItems.map(({product,index})=>buildRow(load,review,product,index,allowed)).join("");
    sections.push('<section class="cc-aisle">'+header+rows+'</section>');
   }
   const buscando=articulo.trim().length>0;
   const encontrados=buscando?load.products.map((product,index)=>({product,index})).filter(({product})=>articuloCoincide(product,articulo,nombreDe(product))):[];
   const resultados='<div class="cc-groups cc-search-results" id="ccLines"><p class="cc-search-count" role="status">'+
    (encontrados.length?encontrados.length+(encontrados.length===1?' artículo encontrado':' artículos encontrados'):'Ningún artículo coincide con «'+esc(articulo)+'»')+'</p>'+
    (encontrados.length?'<section class="cc-aisle">'+encontrados.map(({product,index})=>buildRow(load,review,product,index,allowed,true)).join("")+'</section>':"")+'</div>';
   const filters=[["all","Todas"],["pending","Pendientes"],["incident","Incidencias"]].map(([value,label])=>
    '<button type="button" class="cc-menu-option" role="menuitemradio" aria-checked="'+(filter===value)+
    '" data-filter="'+value+'">'+label+'</button>').join("");
   const modes=[["list","Lista"],["single","Uno a uno"]].map(([value,label])=>
    '<button type="button" class="cc-menu-option" role="menuitemradio" aria-checked="'+(viewMode===value)+
    '" data-mode="'+value+'">'+label+'</button>').join("");
   const plate=matriculaDe(load)||"Sin matrícula";
   const filterLabel={all:"Todas",pending:"Pendientes",incident:"Incidencias"}[filter]||"Todas";
   const viewLabel=viewMode==="single"?"Uno a uno":"Lista";
   // 17/12 Jose: el aviso «Artículo comprobado» sale encima del buscador, sin mover el botón de verificar.
   const toast=FEATURES.pending&&undo?.loadId===load.id
    ?'<div class="cc-toast" role="status"><span>✓ Artículo comprobado</span><button type="button" data-undo>Deshacer</button></div>'
    :"";
   const toolbar='<div class="cc-toolbar'+(FEATURES.sticky?" is-sticky":"")+'">'+
    '<div class="cc-heading"><strong class="cc-plate" aria-label="Matrícula del camión">'+esc(plate)+
    '</strong><span class="cc-load-id">'+esc(load.id)+'</span>'+(preparador?'<span class="cc-load-prep">👷 '+esc(preparador)+'</span>':"")+'</div>'+
    '<div class="cc-progress"><strong>'+summary.checked+'/'+summary.total+
    ' comprobadas · '+summary.incidents+' incidencias</strong></div>'+
    '<div class="cc-article-search"><input id="ccArticulo" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="Buscar artículo: nombre, código o ubicación" aria-label="Buscar artículo en esta carga" value="'+esc(articulo)+'">'+
     (buscando?'<button type="button" id="ccArticuloBorrar" aria-label="Borrar búsqueda">✕</button>':"")+(finalReviewOpen?"":toast)+'</div>'+
    '<div class="cc-menu-row" role="group" aria-label="Controles de verificación física">'+
     '<div class="cc-menu" data-cc-menu="filter">'+
      '<button type="button" class="cc-menu-trigger" data-menu-toggle="filter" aria-haspopup="menu" aria-controls="cc-menu-filter" aria-expanded="'+(openMenu==="filter")+'">Filtro: '+esc(filterLabel)+' <span aria-hidden="true">▾</span></button>'+
      '<div id="cc-menu-filter" class="cc-menu-popup" role="menu" aria-label="Filtrar comprobaciones"'+(openMenu==="filter"?"":' hidden')+'>'+filters+'</div></div>'+
     '<div class="cc-menu" data-cc-menu="view">'+
      '<button type="button" class="cc-menu-trigger" data-menu-toggle="view" aria-haspopup="menu" aria-controls="cc-menu-view" aria-expanded="'+(openMenu==="view")+'">Vista: '+esc(viewLabel)+' <span aria-hidden="true">▾</span></button>'+
      '<div id="cc-menu-view" class="cc-menu-popup" role="menu" aria-label="Modo de presentación"'+(openMenu==="view"?"":' hidden')+'>'+modes+'</div></div>'+
     '<div class="cc-menu cc-menu--history" data-cc-menu="history">'+
      '<button type="button" class="cc-menu-trigger" data-menu-toggle="history" aria-haspopup="dialog" aria-controls="cc-menu-history" aria-expanded="'+(openMenu==="history")+'"><span class="cc-solo-ancho">Últimos 5 movimientos</span><span class="cc-solo-movil">Movimientos</span> <span aria-hidden="true">▾</span></button>'+
      '<div id="cc-menu-history" class="cc-menu-popup cc-menu-popup--history" role="region" aria-label="Últimos cinco movimientos"'+(openMenu==="history"?"":' hidden')+'>'+
       renderHistory(load,review,allowed)+'</div></div></div></div>';
   const body=finalReviewOpen
    ?renderFinalReview(load,review,summary,allowed)
    :buscando
     ?resultados
    :viewMode==="single"
     ?buildOneByOne(load,review,summary,allowed,"")
     :'<div class="cc-groups" id="ccLines">'+sections.join("")+'</div>';
   set(avisoPrep+(warning?'<p role="alert" class="status '+(stale||!verificationAllowed(load)?'error':'warn')+'">'+esc(warning)+'</p>':"")+
    (review.closedAt?'<p class="status">Revisión cerrada: '+esc(review.closedAt)+'</p>':"")+
    toolbar+
    (()=>{const d=datosReparto(load);return finalReviewOpen?"":'<div class="cc-reparto">'+
     '<div><span>Repartidor</span><strong>'+esc(d.repartidor||"Sin dato")+'</strong></div>'+
     '<div class="cc-reparto-obs'+(d.observaciones?" cc-reparto-obs--con":"")+'"><span>Observaciones</span><strong>'+esc(d.observaciones||"Sin observaciones")+'</strong></div>'+botonFotos(load)+'</div>';})()+
    body+
    (!finalReviewOpen&&viewMode==="list"?'<button type="button" class="cc-final-entry" data-final-open>'+
     (review.closedAt?"Ver revisión final":"Revisión final antes de cerrar")+'</button>':"")+
    '<p id="ccMessage" role="status" class="status"></p>');
   updateStickyOffset();
   const campoArticulo=root.querySelector("#ccArticulo");
   if(campoArticulo){
    campoArticulo.oninput=event=>{
     articulo=event.target.value;render();
     const input=root.querySelector("#ccArticulo");
     if(input){input.focus();input.setSelectionRange(articulo.length,articulo.length);}
    };
    root.querySelector("#ccArticuloBorrar")?.addEventListener("click",()=>{articulo="";render();root.querySelector("#ccArticulo")?.focus();});
   }
   root.querySelectorAll("[data-menu-toggle]").forEach(button=>button.onclick=()=>{
    const name=button.dataset.menuToggle;
    openMenu=openMenu===name?null:name;
    syncMenus();
    if(openMenu==="filter"||openMenu==="view"){
     root.querySelector('[data-cc-menu="'+openMenu+'"] [aria-checked="true"]')?.focus({preventScroll:true});
    }
   });
   root.querySelectorAll("[data-mode]").forEach(button=>button.onclick=()=>{
    const next=button.dataset.mode==="single"?"single":"list";
    if(viewMode===next){closeMenu(true);return;}
    openMenu=null;viewMode=next;oneCursor=null;oneLockUntil=0;finalReviewOpen=false;
    manuallyCollapsed.clear();manuallyExpanded.clear();previousPending.clear();
    try{storage.setItem(MODE_KEY,viewMode);}catch{}
    render();
   });
   root.querySelectorAll("[data-history-revert]").forEach(button=>button.onclick=event=>{
    if(!isShortClick(event))return;
    const index=Number(button.dataset.historyRevert);
    revertHistory(load,index,review.audit?.[index]);
   });
   root.querySelectorAll("[data-filter]").forEach(button=>button.onclick=()=>{
    const next=button.dataset.filter;
    if(filter===next){closeMenu(true);return;}
    openMenu=null;filter=next;oneCursor=null;finalReviewOpen=false;manuallyCollapsed.clear();manuallyExpanded.clear();render();
   });
   root.querySelectorAll("[data-group]").forEach(button=>button.onclick=()=>{
    const key=button.dataset.group;
    const expanded=button.getAttribute("aria-expanded")==="true";
    if(expanded){manuallyExpanded.delete(key);manuallyCollapsed.add(key);}
    else{manuallyCollapsed.delete(key);manuallyExpanded.add(key);}
    render();
   });
   root.querySelectorAll("[data-toggle]").forEach(button=>button.onclick=event=>{
    if(!isShortClick(event))return;
    const index=Number(button.dataset.toggle);
    const status=statusOf(getReview(storage,scope,load).review,index);
    apply(load,index,status==="ok"?"pending":"ok",null,"",true);
   });
   root.querySelectorAll("[data-ficha]").forEach(button=>button.onclick=()=>{
    const product=load.products[Number(button.dataset.ficha)];
    if(product)void fichaArticulo?.(product,{alCambiarNombre:()=>{if(!disposed&&!incSub)render();}});
   });
   root.querySelectorAll("[data-fotos]").forEach(button=>button.onclick=()=>fotos.abrir(load,{cerrada:Boolean(review.closedAt)}));
   root.querySelectorAll("[data-foto-linea]").forEach(button=>button.onclick=()=>{
    const index=Number(button.dataset.fotoLinea);
    if(fotos.deLinea(load,index).length)fotos.abrir(load,{cerrada:Boolean(review.closedAt)});else fotos.hacerFoto(load,index);
   });
   root.querySelectorAll("[data-ok]").forEach(button=>button.onclick=()=>apply(load,Number(button.dataset.ok),"ok",null,"",true));
   root.querySelectorAll("[data-reset]").forEach(button=>button.onclick=()=>apply(load,Number(button.dataset.reset),"pending"));
   root.querySelectorAll("[data-incident]").forEach(button=>button.onclick=event=>{
    if(!isShortClick(event))return;
    requestIncident(load,Number(button.dataset.incident));
   });
   root.querySelectorAll("[data-single-ok]").forEach(button=>button.onclick=event=>{
    if(!isShortClick(event)||performance.now()<oneLockUntil)return;
    const index=Number(button.dataset.singleOk);
    const state=statusOf(getReview(storage,scope,load).review,index);
    oneCursor=index+1;oneLockUntil=performance.now()+400;
    apply(load,index,state==="ok"?"pending":"ok",null,"",false);
   });
   root.querySelectorAll("[data-single-incident]").forEach(button=>button.onclick=event=>{
    if(!isShortClick(event)||performance.now()<oneLockUntil)return;
    requestIncident(load,Number(button.dataset.singleIncident),true);
   });
   root.querySelectorAll("[data-one-nav]").forEach(button=>button.onclick=event=>{
    if(!isShortClick(event))return;
    const eligible=load.products.map((_,index)=>index)
     .filter(index=>filter==="all"||statusOf(review,index)===filter);
    if(!eligible.length)return;
    const position=Math.max(0,eligible.indexOf(oneCursor));
    const delta=button.dataset.oneNav==="prev"?-1:1;
    oneCursor=eligible[(position+delta+eligible.length)%eligible.length];
    render();
   });
   root.querySelector("[data-undo]")?.addEventListener("click",()=>{
    if(!undo||undo.loadId!==load.id)return;
    const action=undo;clearUndo();
    const latest=getReview(storage,scope,load);
    if(latest.review.lines[action.index]?.status!=="ok"){render();return;}
    apply(load,action.index,action.from,action.quantity,action.note);
   });
   root.querySelectorAll("[data-final-open]").forEach(button=>button.onclick=()=>{
    finalReviewOpen=true;openMenu=null;clearUndo();render();
   });
   root.querySelector("[data-final-back]")?.addEventListener("click",()=>{
    finalReviewOpen=false;render();
   });
   root.querySelector("[data-final-pending]")?.addEventListener("click",()=>{
    finalReviewOpen=false;filter="pending";oneCursor=null;render();
   });
   root.querySelectorAll("[data-final-edit]").forEach(button=>button.onclick=event=>{
    if(!isShortClick(event)||!allowed||review.closedAt)return;
    requestIncident(load,Number(button.dataset.finalEdit));
   });
   root.querySelector("[data-elegir-prep]")?.addEventListener("click",event=>{
    const button=event.currentTarget;button.disabled=true;
    Promise.resolve(elegirPreparador(load,filaPreparacion(filasPrep,load),filasPrep))
     .then(async ok=>{if(ok)await cargarPreparacion();if(!disposed&&selected===load.id)render();})
     .catch(error=>{button.disabled=false;message(error);});
   });
   root.querySelectorAll("[data-final-anular]").forEach(button=>button.onclick=()=>{
    const index=Number(button.dataset.finalAnular);
    const latest=getReview(storage,scope,load);
    if(latest.stale||latest.review.closedAt||!errores)return;
    if(!confirm("¿Anular este error? Úsalo solo si se marcó por equivocación: no contará para el preparador."))return;
    errores.anular(load,index);render();
   });
   root.querySelectorAll("[data-final-ok]").forEach(button=>button.onclick=event=>{
    if(!isShortClick(event)||!allowed||review.closedAt)return;
    const index=Number(button.dataset.finalOk);
    if(getReview(storage,scope,load).review.lines[index]?.status!=="incident"){render();return;}
    if(!confirm(errores?"¿Ya está corregido? El artículo queda correcto y el error sigue registrado para el preparador.":"¿Confirmar como correcto este artículo y eliminar su incidencia?"))return;
    const latest=getReview(storage,scope,load);
    if(latest.stale||latest.review.closedAt||latest.review.lines[index]?.status!=="incident"){
     message("El artículo ha cambiado. Actualiza la revisión.");return;
    }
    apply(load,index,"ok");
   });
   root.querySelector("[data-final-close]")?.addEventListener("click",async event=>{
    if(!isShortClick(event))return;
    const boton=event.currentTarget;
    try{
     // Fotos voluntarias: solo se recuerda, nunca impide cerrar.
     if(fotos&&admiteFotos(load)){
      const conIncidencia=load.products.map((_,index)=>index).filter(index=>statusOf(getReview(storage,scope,load).review,index)==="incident");
      boton.disabled=true;
      const seguir=await fotos.avisoCierre(load,conIncidencia);
      boton.disabled=false;
      if(!seguir||disposed||selected!==load.id)return;
     }
     const fresh=getReview(storage,scope,load);
     if(fresh.stale||fresh.review.closedAt||!verificationAllowed(load)){
      throw Error("Esta revisión no permite el cierre.");
     }
     const total=reviewSummary(fresh.review,load);
     if(total.pending)throw Error("Quedan "+total.pending+" artículos pendientes.");
     const confirmationText=total.incidents
      ?"Se cerrará la revisión de "+load.id+" aceptando expresamente "+total.incidents+" incidencias. ¿Confirmar cierre?"
      :"¿Confirmar el cierre definitivo de la revisión "+load.id+"?";
     if(!confirm(confirmationText))return;
     const again=getReview(storage,scope,load);
     if(again.stale||again.review.closedAt||!verificationAllowed(load)||
      JSON.stringify(again.review)!==JSON.stringify(fresh.review)){
      throw Error("La revisión ha cambiado durante la confirmación. Vuelve a comprobarla.");
     }
     const cerrada=closeReview(again.review,load,{acceptIncidents:total.incidents>0});
     saveReview(storage,scope,cerrada);
     verificacion?.cerrar(load,total.incidents>0,cerrada.closedAt);
     // 24/12 Jose: cerrada la revisión, se vuelve solo a la lista de cargas.
     clearUndo();volverALista();
    }catch(error){message(error);}
   });

  }catch(error){set('<p role="alert" class="status error">No se pudieron leer las hojas: '+esc(error.message)+'</p>');}
 }
 render();
 void cargarPreparacion();
 // Primero las cargas del servidor, para que la verificación compartida las encuentre.
 void cargarServidor().then(()=>sincronizar());
 void cargarNombres();
 return {refresh:render,back:()=>{
  if(!disposed&&incSub){if(!incSub.back?.())cerrarIncidencias();return true;}
  if(disposed||!selected)return false;
  volverALista();return true;
 },clear:()=>{
  disposed=true;if(timerSync)clearInterval(timerSync);globalThis.removeEventListener?.("resize",alRedimensionar);clearTimeout(ajusteTimer);incSub?.clear?.();incSub=null;resetDisplay();resizeObserver?.disconnect();pointerGestures.clear();
   root.removeEventListener("pointerdown",gestureDown);root.removeEventListener("pointermove",gestureMove);
   root.removeEventListener("pointerup",gestureEnd);root.removeEventListener("pointercancel",gestureCancel);
   document.removeEventListener("pointerdown",handleOutsidePointer);document.removeEventListener("focusin",handleMenuFocus);
   root.removeEventListener("keydown",handleMenuKeydown);
   root.classList.remove("cc-active","cc-mode-single");
  root.style.removeProperty("--cc-sticky-top");root.closest("#controlChecklistView")?.classList.remove("cc-detail-open");selected=null;root.replaceChildren();
 }};
}
