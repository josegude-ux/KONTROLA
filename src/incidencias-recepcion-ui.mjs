// VISURA PREPARA · Pantallas de Control de incidencias (dentro de Control de Cargas).
// Supabase decide los permisos; esta pantalla solo muestra lo que cada rol puede usar.
import {TIPOS,RESULTADOS,puedeRevisar,tipoLabel,resultadoLabel,cargasServidorPorId,cargaAdmiteIncidencias,
 productosDeCarga,buscarProductos,validarBorrador,parametrosAnotar,usaDiferencia,preparadaDe,diferencia,fechaHora,
 fmtCantidad,medidasFoto,resumenPorTipo,csvResumen} from "./incidencias-recepcion.mjs";

const BUCKET="visura-incidencias";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const errorTexto=e=>{
 const m=String(e?.message||e||"");
 if(/SIN_AUTORIZACION|42501|permission/i.test(m))return "No tienes permiso para esta acción.";
 if(/CARGA_NO_FINALIZADA/.test(m))return "La carga todavía no tiene la preparación terminada.";
 if(/Failed to fetch|NetworkError|network/i.test(m))return "Sin conexión. Comprueba la cobertura y vuelve a intentarlo.";
 return "No se pudo completar: "+m;
};
const hoyISO=(d=new Date())=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Madrid"}).format(d);

async function reducirFoto(file){
 if(typeof createImageBitmap!=="function"||typeof document==="undefined")return file;
 try{
  const img=await createImageBitmap(file);
  const {ancho,alto}=medidasFoto(img.width,img.height);
  const canvas=document.createElement("canvas");canvas.width=ancho;canvas.height=alto;
  canvas.getContext("2d").drawImage(img,0,0,ancho,alto);img.close?.();
  const blob=await new Promise(r=>canvas.toBlob(r,"image/jpeg",0.8));
  return blob||file;
 }catch{return file;}
}

export function createIncidenciasController({client,perfil,userId}){
 const revisor=puedeRevisar(perfil);
 const db=client;

 // Estado de cada carga de este móvil en el servidor y cuántas incidencias tiene.
 // Se guarda 30 s para no consultar el servidor en cada pulsación del buscador.
 let cache=null;
 const invalidar=()=>{cache=null;};
 function estados(loads){
  const clave=(loads||[]).map(l=>l.id+"|"+l.pdfHash).sort().join(",");
  if(cache&&cache.clave===clave&&Date.now()-cache.en<30000)return cache.promesa;
  const promesa=consultarEstados(loads);
  cache={clave,en:Date.now(),promesa};
  promesa.catch(()=>{if(cache?.promesa===promesa)cache=null;});
  return promesa;
 }
 async function consultarEstados(loads){
  const ids=[...new Set((loads||[]).map(l=>l.id).filter(Boolean))];
  if(!db||!ids.length)return new Map();
  const {data:filas,error}=await db.from("visura_p3_cargas")
   .select("id,almacen,codigo,pdf_hash,estado,operario_nombre,ruta,matricula").in("codigo",ids);
  if(error)throw error;
  const porLoad=cargasServidorPorId(loads,filas);
  const cargaIds=[...porLoad.values()].filter(cargaAdmiteIncidencias).map(f=>f.id);
  const cuenta=new Map();
  if(cargaIds.length){
   const {data:incs,error:e2}=await db.from("visura_inc_incidencias").select("carga_id,estado").in("carga_id",cargaIds);
   if(e2)throw e2;
   for(const i of incs||[]){
    const c=cuenta.get(i.carga_id)||{total:0,pendientes:0};
    c.total++;if(i.estado==="pendiente")c.pendientes++;
    cuenta.set(i.carga_id,c);
   }
  }
  const out=new Map();
  for(const [loadId,fila] of porLoad)out.set(loadId,{fila,finalizada:cargaAdmiteIncidencias(fila),...(cuenta.get(fila.id)||{total:0,pendientes:0})});
  return out;
 }

 // Tarjeta de una incidencia (misma en la carga y en el resumen).
 function tarjeta(i,{conCarga=false,historial=null,revisando=null}={}){
  const cambiado=i.tipo==="cambiado";
  const producto=cambiado
   ?'<p><b>Debía ir:</b> '+esc(i.producto_sku)+' · '+esc(i.producto_descripcion)+'</p><p><b>Se metió:</b> '+esc(i.erroneo_sku)+' · '+esc(i.erroneo_descripcion||"")+'</p>'
   :'<p><b>'+esc(i.producto_sku)+'</b> · '+esc(i.producto_descripcion)+'</p>';
  const cantidades=usaDiferencia(i.tipo)
   ?'<div class="inc-cantidades"><span>Preparada<b>'+fmtCantidad(i.cantidad_preparada)+'</b></span><span>Recibida<b>'+fmtCantidad(i.cantidad_recibida)+'</b></span><span class="inc-dif">'+(i.tipo==="falta"?"Faltan":"Sobran")+'<b>'+fmtCantidad(i.cantidad)+'</b></span><small>'+esc(i.unidad)+'</small></div>'
   :'<p class="inc-cantidad">Cantidad: <b>'+fmtCantidad(i.cantidad)+'</b> '+esc(i.unidad)+(i.cantidad_preparada!=null?' <span class="muted">(en la carga: '+fmtCantidad(i.cantidad_preparada)+')</span>':"")+'</p>';
  const ACC={anotada:"Anotada",foto:"Foto añadida",revision:"Revisión"};
  const hist=revisor?'<details class="inc-historial" data-historial="'+esc(i.id)+'"'+(historial?" open":"")+'><summary>Historial</summary>'+
   (historial?historial.map(e=>'<p>'+esc(fechaHora(e.en))+' · '+esc(e.actor_nombre)+' · '+esc(ACC[e.accion]||e.accion)+
    (e.accion==="revision"?': '+esc(e.estado==="revisada"?"Revisada · "+resultadoLabel(e.resultado):"Pendiente de revisar"):"")+
    (e.comentario?' · «'+esc(e.comentario)+'»':"")+'</p>').join("")||'<p class="muted">Sin movimientos.</p>':'<p class="muted">Cargando…</p>')+'</details>':"";
  const foto=i.foto_ruta?'<button type="button" class="secondary inc-ver-foto" data-foto="'+esc(i.foto_ruta)+'">📷 Ver foto</button>':
   (i.tipo==="rotura"&&i.anotado_por===userId?'<label class="secondary inc-add-foto">📷 Añadir foto<input type="file" accept="image/*" capture="environment" data-foto-para="'+esc(i.id)+'" hidden></label>':"");
  const estado=i.estado==="revisada"
   ?'<span class="inc-estado inc-estado--ok">✓ Revisada · '+esc(resultadoLabel(i.resultado))+'</span>'
   :'<span class="inc-estado inc-estado--pend">◷ Pendiente de revisar</span>';
  let revision="";
  if(i.estado==="revisada"&&(i.revisado_nombre||i.revision_comentario))
   revision='<p class="muted">Revisó '+esc(i.revisado_nombre||"")+' · '+esc(fechaHora(i.revisado_en))+(i.revision_comentario?' · «'+esc(i.revision_comentario)+'»':"")+'</p>';
  let controles="";
  if(revisor){
   const r=revisando||{estado:i.estado,resultado:i.resultado||"",comentario:i.revision_comentario||""};
   controles='<div class="inc-revisar" data-revisar="'+esc(i.id)+'">'+
    '<div class="inc-seg" role="group" aria-label="Estado">'+
     [["pendiente","Pendiente de revisar"],["revisada","Revisada"]].map(([v,l])=>'<button type="button" data-rev-estado="'+v+'" aria-pressed="'+(r.estado===v)+'">'+l+'</button>').join("")+'</div>'+
    (r.estado==="revisada"?'<div class="inc-resultados" role="group" aria-label="Resultado">'+RESULTADOS.map(x=>'<button type="button" data-rev-resultado="'+x.id+'" aria-pressed="'+(r.resultado===x.id)+'">'+esc(x.label)+'</button>').join("")+'</div>':"")+
    '<label>Comentario de la revisión<textarea data-rev-comentario rows="2" maxlength="500">'+esc(r.comentario)+'</textarea></label>'+
    '<button type="button" class="primary full" data-rev-guardar>Guardar revisión</button></div>';
  }
  return '<article class="inc-card inc-card--'+esc(i.tipo)+'">'+
   '<div class="inc-card-head"><span class="inc-tipo">'+esc(TIPOS.find(t=>t.id===i.tipo)?.icon||"")+' '+esc(tipoLabel(i.tipo))+'</span>'+estado+'</div>'+
   (conCarga?'<p class="inc-carga"><b>'+esc(i.codigo)+'</b>'+(i.preparador?' · Preparó: '+esc(i.preparador):"")+(i.ruta?' · '+esc(i.ruta):"")+'</p>':"")+
   producto+cantidades+
   (i.comentario?'<p>«'+esc(i.comentario)+'»</p>':"")+
   '<p class="muted">Anotó '+esc(i.anotado_nombre)+' · '+esc(fechaHora(i.anotado_en))+'</p>'+
   foto+revision+hist+controles+'</article>';
 }

 // Historial de una incidencia (solo responsables; se carga al abrirlo).
 async function cargarHistorial(id){
  const {data,error}=await db.from("visura_inc_eventos").select("accion,estado,resultado,comentario,actor_nombre,en").eq("incidencia_id",id).order("id");
  if(error)throw error;
  return data||[];
 }

 // Conecta los botones comunes de las tarjetas (foto, añadir foto, revisión).
 function conectarTarjetas(root,lista,estadoRev,historiales,{onCambio,onMensaje}){
  root.querySelectorAll("[data-historial]").forEach(d=>d.ontoggle=async()=>{
   const id=d.dataset.historial;
   if(!d.open){historiales.delete(id);return;}
   if(historiales.has(id))return;
   try{historiales.set(id,await cargarHistorial(id));onCambio(false);}catch(e){onMensaje(errorTexto(e),true);}
  });
  root.querySelectorAll("[data-foto]").forEach(b=>b.onclick=async()=>{
   const w=window.open("","_blank");
   try{
    const {data,error}=await db.storage.from(BUCKET).createSignedUrl(b.dataset.foto,300);
    if(error)throw error;
    if(w)w.location.href=data.signedUrl;else location.assign(data.signedUrl);
   }catch(e){w?.close();onMensaje(errorTexto(e),true);}
  });
  root.querySelectorAll("[data-foto-para]").forEach(input=>input.onchange=async()=>{
   const file=input.files?.[0];if(!file)return;
   const inc=lista.find(x=>x.id===input.dataset.fotoPara);if(!inc)return;
   onMensaje("Subiendo foto…");
   try{await subirFoto(inc,file);onMensaje("Foto guardada.");await onCambio();}
   catch(e){onMensaje(errorTexto(e),true);}
  });
  root.querySelectorAll("[data-revisar]").forEach(box=>{
   const id=box.dataset.revisar,inc=lista.find(x=>x.id===id);if(!inc)return;
   const actual=()=>estadoRev.get(id)||{estado:inc.estado,resultado:inc.resultado||"",comentario:inc.revision_comentario||""};
   const guardarTexto=()=>{const t=box.querySelector("[data-rev-comentario]");if(t)estadoRev.set(id,{...actual(),comentario:t.value});};
   box.querySelectorAll("[data-rev-estado]").forEach(b=>b.onclick=()=>{guardarTexto();estadoRev.set(id,{...actual(),estado:b.dataset.revEstado});onCambio(false);});
   box.querySelectorAll("[data-rev-resultado]").forEach(b=>b.onclick=()=>{guardarTexto();estadoRev.set(id,{...actual(),resultado:b.dataset.revResultado});onCambio(false);});
   box.querySelector("[data-rev-comentario]").oninput=guardarTexto;
   box.querySelector("[data-rev-guardar]").onclick=async ev=>{
    guardarTexto();const r=actual();
    if(r.estado==="revisada"&&!r.resultado){onMensaje("Elige el resultado de la revisión.",true);return;}
    ev.target.disabled=true;
    try{
     const {error}=await db.rpc("visura_inc_revisar",{p_id:id,p_estado:r.estado,p_resultado:r.estado==="revisada"?r.resultado:null,p_comentario:r.comentario});
     if(error)throw error;
     estadoRev.delete(id);onMensaje("Revisión guardada.");await onCambio();
    }catch(e){ev.target.disabled=false;onMensaje(errorTexto(e),true);}
   };
  });
 }

 async function subirFoto(inc,file){
  const blob=await reducirFoto(file);
  const ruta=inc.almacen+"/"+inc.id+"/"+crypto.randomUUID()+".jpg";
  const {error}=await db.storage.from(BUCKET).upload(ruta,blob,{contentType:"image/jpeg",upsert:false});
  if(error)throw error;
  const {error:e2}=await db.rpc("visura_inc_adjuntar_foto",{p_id:inc.id,p_ruta:ruta});
  if(e2)throw e2;
 }

 // Pantalla de incidencias de una carga. Devuelve {back,clear}.
 function abrirCarga(root,load,fila,{onClose}){
  let lista=[],form=null,mensaje="",mensajeError=false,cargando=true,closed=false,guardando=false;
  const estadoRev=new Map(),historiales=new Map();
  const productos=productosDeCarga(load);
  const nuevoForm=()=>({tipo:"",producto:null,erroneo:null,cantidad:"",comentario:"",foto:null,buscar:"",buscarErr:"",operationId:crypto.randomUUID()});
  const setMsg=(m,err=false)=>{mensaje=m;mensajeError=err;pintar();};
  async function recargar(){
   cargando=true;pintar();
   try{
    const {data,error}=await db.from("visura_inc_incidencias").select("*").eq("carga_id",fila.id).order("anotado_en",{ascending:true});
    if(error)throw error;
    lista=data||[];cargando=false;historiales.clear();invalidar();pintar();
   }catch(e){cargando=false;setMsg(errorTexto(e),true);}
  }
  function selector(campo,titulo){
   const elegido=form[campo];
   if(elegido)return '<div class="inc-elegido"><p><b>'+esc(titulo)+':</b> '+esc(elegido.sku)+' · '+esc(elegido.descripcion||"")+'</p><button type="button" class="secondary" data-cambiar="'+campo+'">Cambiar</button></div>';
   const q=campo==="producto"?form.buscar:form.buscarErr;
   const encontrados=buscarProductos(productos,q,25);
   const libre=String(q||"").trim();
   return '<div class="inc-selector"><label>'+esc(titulo)+'<input type="search" data-buscar="'+campo+'" value="'+esc(q)+'" placeholder="Código o nombre" autocomplete="off"></label>'+
    '<div class="inc-productos">'+encontrados.map(p=>'<button type="button" data-elegir="'+campo+'" data-sku="'+esc(p.sku)+'"><b>'+esc(p.sku)+'</b><span>'+esc(p.descripcion)+'</span><small>'+fmtCantidad(p.preparada)+' '+esc(p.unidad)+'</small></button>').join("")+
    (libre&&!encontrados.length?'<p class="muted">No está en esta carga.</p>':"")+'</div>'+
    (libre&&!(campo==="producto"&&form.tipo==="falta")?'<button type="button" class="secondary" data-libre="'+campo+'">Usar «'+esc(libre.toUpperCase())+'» como código</button>':"")+'</div>';
  }
  function pintarCantidad(){
   const u=esc(form.producto?.unidad||"");
   const input='<input type="text" inputmode="decimal" data-cantidad value="'+esc(form.cantidad)+'" placeholder="0" aria-label="'+(usaDiferencia(form.tipo)?"Cantidad recibida":"Cantidad")+'">';
   if(!usaDiferencia(form.tipo))
    return '<p class="inc-paso">3. '+(form.tipo==="rotura"?"Cantidad rota":"Cantidad")+'</p><label class="inc-cantidad-input">'+input+' <span>'+u+'</span></label>';
   const prep=preparadaDe(form),dif=diferencia(form);
   const ok=dif!==null&&(form.tipo==="falta"?Number(String(form.cantidad).replace(",","."))<prep:Number(String(form.cantidad).replace(",","."))>prep);
   return '<p class="inc-paso">3. Cantidades</p><div class="inc-cantidades inc-cantidades--form">'+
    '<span>Preparada<b>'+(prep===null?"—":fmtCantidad(prep))+'</b><small>según la carga</small></span>'+
    '<label>Recibida'+input+'</label>'+
    '<span class="inc-dif" data-dif>Diferencia<b>'+(ok?fmtCantidad(dif):"—")+'</b><small>'+u+'</small></span></div>';
  }
  function pintarForm(){
   const t=form.tipo;
   return '<section class="inc-form" aria-label="Anotar incidencia"><h3>Nueva incidencia</h3>'+
    '<p class="inc-paso">1. ¿Qué ha pasado?</p><div class="inc-tipos">'+TIPOS.map(x=>'<button type="button" data-tipo="'+x.id+'" aria-pressed="'+(t===x.id)+'"><span aria-hidden="true">'+x.icon+'</span><b>'+esc(x.label)+'</b><small>'+esc(x.ayuda)+'</small></button>').join("")+'</div>'+
    (t?'<p class="inc-paso">2. Producto</p>'+selector("producto",t==="cambiado"?"Producto que debía ir":"Producto")+
     (t==="cambiado"?selector("erroneo","Producto que se metió por error"):"")+
     pintarCantidad()+
     (t==="rotura"?'<p class="inc-paso">Foto (opcional)</p><label class="secondary inc-add-foto">📷 '+(form.foto?"Foto elegida · cambiar":"Hacer o elegir foto")+'<input type="file" accept="image/*" capture="environment" data-foto-form hidden></label>':"")+
     '<label>Comentario (opcional)<textarea data-comentario rows="2" maxlength="500">'+esc(form.comentario)+'</textarea></label>'+
     '<div class="actions"><button type="button" class="primary" data-guardar'+(guardando?" disabled":"")+'>'+(guardando?"Guardando…":"Guardar incidencia")+'</button><button type="button" class="secondary" data-cancelar>Cancelar</button></div>':
     '<div class="actions"><button type="button" class="secondary" data-cancelar>Cancelar</button></div>')+'</section>';
  }
  function pintar(){
   if(closed)return;
   const pend=lista.filter(i=>i.estado==="pendiente").length;
   root.innerHTML='<div class="inc-pantalla">'+
    '<div class="line"><div><p class="eyebrow">CONTROL DE INCIDENCIAS</p><h2>'+esc(load.id)+'</h2>'+
     '<p class="muted">'+esc(fila.ruta||load.route||"Sin ruta")+(revisor&&fila.operario_nombre?' · Preparó: <b>'+esc(fila.operario_nombre)+'</b>':"")+'</p></div>'+
     '<button type="button" class="secondary" data-volver>← Volver</button></div>'+
    (mensaje?'<p class="status'+(mensajeError?" error":"")+'" role="status">'+esc(mensaje)+'</p>':"")+
    (form?pintarForm():'<button type="button" class="primary full inc-nueva" data-nueva>＋ Anotar incidencia</button>')+
    (cargando?'<p class="muted">Cargando incidencias…</p>':
     lista.length?'<h3>'+(revisor?"Incidencias de la carga":"Anotadas por ti")+' ('+lista.length+(revisor&&pend?', '+pend+' pendientes':"")+')</h3>'+
      lista.map(i=>tarjeta(i,{historial:historiales.get(i.id),revisando:estadoRev.get(i.id)})).join(""):
      '<p class="inc-vacio">Sin incidencias. Si el camión ha vuelto sin problemas no hay que anotar nada.</p>')+
    '</div>';
   root.querySelector("[data-volver]").onclick=()=>onClose();
   root.querySelector("[data-nueva]")?.addEventListener("click",()=>{form=nuevoForm();mensaje="";pintar();});
   conectarTarjetas(root,lista,estadoRev,historiales,{onCambio:async(re=true)=>{if(re)await recargar();else pintar();},onMensaje:setMsg});
   if(!form)return;
   root.querySelectorAll("[data-tipo]").forEach(b=>b.onclick=()=>{form.tipo=b.dataset.tipo;if(form.tipo!=="cambiado")form.erroneo=null;if(form.tipo!=="rotura")form.foto=null;pintar();});
   root.querySelector("[data-cancelar]").onclick=()=>{form=null;mensaje="";pintar();};
   root.querySelectorAll("[data-buscar]").forEach(input=>input.oninput=()=>{
    const campo=input.dataset.buscar;
    if(campo==="producto")form.buscar=input.value;else form.buscarErr=input.value;
    pintar();
    const again=root.querySelector('[data-buscar="'+campo+'"]');
    if(again){again.focus();again.setSelectionRange(again.value.length,again.value.length);}
   });
   root.querySelectorAll("[data-elegir]").forEach(b=>b.onclick=()=>{
    const p=productos.find(x=>x.sku===b.dataset.sku);if(!p)return;
    form[b.dataset.elegir]={sku:p.sku,descripcion:p.descripcion,unidad:p.unidad,preparada:p.preparada};pintar();
   });
   root.querySelectorAll("[data-libre]").forEach(b=>b.onclick=()=>{
    const campo=b.dataset.libre,q=String(campo==="producto"?form.buscar:form.buscarErr).trim().toUpperCase();
    if(q)form[campo]={sku:q.slice(0,60),descripcion:"",unidad:""};pintar();
   });
   root.querySelectorAll("[data-cambiar]").forEach(b=>b.onclick=()=>{form[b.dataset.cambiar]=null;pintar();});
   const cant=root.querySelector("[data-cantidad]");
   if(cant)cant.oninput=()=>{
    form.cantidad=cant.value;
    const d=root.querySelector("[data-dif] b");
    if(d){const dif=diferencia(form),prep=preparadaDe(form),rec=Number(String(form.cantidad).replace(",","."));
     d.textContent=dif!==null&&(form.tipo==="falta"?rec<prep:rec>prep)?fmtCantidad(dif):"—";}
   };
   const com=root.querySelector("[data-comentario]");if(com)com.oninput=()=>{form.comentario=com.value;};
   const foto=root.querySelector("[data-foto-form]");if(foto)foto.onchange=()=>{form.foto=foto.files?.[0]||null;pintar();};
   root.querySelector("[data-guardar]")?.addEventListener("click",async()=>{
    const errores=validarBorrador(form);
    if(errores.length){setMsg(errores.join(" "),true);return;}
    guardando=true;mensaje="";pintar();
    try{
     const {data:id,error}=await db.rpc("visura_inc_anotar",parametrosAnotar(form,fila.id,form.operationId));
     if(error)throw error;
     let aviso="Incidencia guardada.";
     if(form.foto){
      try{await subirFoto({id,almacen:fila.almacen},form.foto);}
      catch{aviso="Incidencia guardada, pero la foto no se ha podido subir. Usa «Añadir foto» en la incidencia.";}
     }
     guardando=false;form=null;mensaje=aviso;mensajeError=false;await recargar();
    }catch(e){guardando=false;setMsg(errorTexto(e),true);}
   });
  }
  pintar();void recargar();
  return {
   back(){if(form){form=null;mensaje="";pintar();return true;}return false;},
   clear(){closed=true;}
  };
 }

 // Resumen con filtros (solo responsables y administración).
 function abrirResumen(root,{onClose}){
  if(!revisor){onClose();return {back:()=>false,clear(){}};}
  const hace7=new Date(Date.now()-6*864e5);
  const filtros={desde:hoyISO(hace7),hasta:hoyISO(),preparador:"",producto:"",tipo:"",soloPendientes:false};
  let filas=[],mensaje="",mensajeError=false,cargando=false,closed=false,preparadores=[];
  const estadoRev=new Map(),historiales=new Map();
  const setMsg=(m,err=false)=>{mensaje=m;mensajeError=err;pintar();};
  async function buscar(){
   cargando=true;historiales.clear();pintar();
   try{
    const {data,error}=await db.rpc("visura_inc_resumen",{p_desde:filtros.desde||null,p_hasta:filtros.hasta||null,
     p_preparador:filtros.preparador||null,p_producto:filtros.producto||null,p_tipo:filtros.tipo||null});
    if(error)throw error;
    filas=data||[];cargando=false;mensaje="";invalidar();pintar();
   }catch(e){cargando=false;setMsg(errorTexto(e),true);}
  }
  function pintar(){
   if(closed)return;
   const vista=filtros.soloPendientes?filas.filter(f=>f.estado==="pendiente"):filas;
   const cuenta=resumenPorTipo(vista);
   root.innerHTML='<div class="inc-pantalla">'+
    '<div class="line"><div><p class="eyebrow">CONTROL DE INCIDENCIAS</p><h2>Resumen de incidencias</h2></div><button type="button" class="secondary" data-volver>← Volver</button></div>'+
    '<form class="inc-filtros" data-filtros>'+
     '<label>Desde<input type="date" name="desde" value="'+esc(filtros.desde)+'"></label>'+
     '<label>Hasta<input type="date" name="hasta" value="'+esc(filtros.hasta)+'"></label>'+
     '<label>Preparador<input type="search" name="preparador" list="incPreparadores" value="'+esc(filtros.preparador)+'" placeholder="Todos"></label>'+
     '<datalist id="incPreparadores">'+preparadores.map(n=>'<option value="'+esc(n)+'">').join("")+'</datalist>'+
     '<label>Producto<input type="search" name="producto" value="'+esc(filtros.producto)+'" placeholder="Código o nombre"></label>'+
     '<label>Tipo<select name="tipo"><option value="">Todos</option>'+TIPOS.map(t=>'<option value="'+t.id+'"'+(filtros.tipo===t.id?" selected":"")+'>'+esc(t.label)+'</option>').join("")+'</select></label>'+
     '<label class="inc-check"><input type="checkbox" name="soloPendientes"'+(filtros.soloPendientes?" checked":"")+'> Solo pendientes de revisar</label>'+
     '<div class="actions"><button type="submit" class="primary">Buscar</button><button type="button" class="secondary" data-csv'+(vista.length?"":" disabled")+'>Exportar Excel (CSV)</button></div>'+
    '</form>'+
    (mensaje?'<p class="status'+(mensajeError?" error":"")+'" role="status">'+esc(mensaje)+'</p>':"")+
    (cargando?'<p class="muted">Buscando…</p>':
     '<p class="inc-totales"><b>'+vista.length+'</b> incidencias · '+TIPOS.map(t=>esc(t.label)+': '+cuenta[t.id]).join(" · ")+(filas.length>=1000?" (máximo 1000)":"")+'</p>'+
     vista.map(i=>tarjeta(i,{conCarga:true,historial:historiales.get(i.id),revisando:estadoRev.get(i.id)})).join(""))+
    '</div>';
   root.querySelector("[data-volver]").onclick=()=>onClose();
   const f=root.querySelector("[data-filtros]");
   f.onsubmit=ev=>{ev.preventDefault();const d=new FormData(f);
    for(const k of ["desde","hasta","preparador","producto","tipo"])filtros[k]=String(d.get(k)||"");
    filtros.soloPendientes=d.get("soloPendientes")==="on";void buscar();};
   root.querySelector("[data-csv]").onclick=()=>{
    const url=URL.createObjectURL(new Blob([csvResumen(vista)],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="incidencias_"+(filtros.desde||"inicio")+"_"+(filtros.hasta||"hoy")+".csv";
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   };
   conectarTarjetas(root,vista,estadoRev,historiales,{onCambio:async(re=true)=>{if(re)await buscar();else pintar();},onMensaje:setMsg});
  }
  (async()=>{
   try{
    const {data}=await db.from("visura_p3_operarios").select("nombre").eq("activo",true).order("nombre");
    preparadores=[...new Set((data||[]).map(r=>r.nombre).filter(Boolean))];
   }catch{}
   await buscar();
  })();
  pintar();
  return {back:()=>false,clear(){closed=true;}};
 }

 return {revisor,estados,abrirCarga,abrirResumen};
}
