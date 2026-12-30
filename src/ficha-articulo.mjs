// VISURA PREPARA · Ficha de artículo dentro de Control de Cargas (verificación).
// Al tocar un artículo se ven sus ubicaciones y existencias según el último
// «Diario de inventario físico de almacén» del ERP subido en INVENTA.
// SOLO LECTURA (RPC visura_ficha_articulo): es una foto del día del diario, no stock en tiempo real.
import {mensajeError} from "./nombres-articulo.mjs";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};
const cantidad=n=>num(n).toLocaleString("es-ES",{maximumFractionDigits:3});
const fecha=v=>{
 const m=String(v??"").match(/^(\d{4})-(\d{2})-(\d{2})/);
 return m?m[3]+"/"+m[2]+"/"+m[1]:"";
};
// Fecha del inventario: la del nombre del archivo (20261210-Diario…) o, si no la trae, la de subida.
export function fechaInventario(inventario){
 const m=String(inventario?.archivo??"").match(/^(20\d{2})(\d{2})(\d{2})/);
 if(m)return m[3]+"/"+m[2]+"/"+m[1];
 const subido=inventario?.subido_en?new Date(inventario.subido_en):null;
 return subido&&!Number.isNaN(subido.getTime())?subido.toLocaleDateString("es-ES",{timeZone:"Europe/Madrid"}):"";
}

// Zonas del diario que NO son mercancía disponible en estanterías.
// 10-CARGA: ubicaciones de carga (Z10-…-CAR-…), ya en camiones. 10-MERMAS / 10-LIQUIDA: devoluciones, mermas y liquidación.
const ZONAS_FUERA={"10-CARGA":"camion","10-MERMAS":"devolucion","10-LIQUIDA":"devolucion"};
export function grupoDeZona(zona,ubicacion=""){
 const z=String(zona||"").trim().toUpperCase();
 if(ZONAS_FUERA[z])return ZONAS_FUERA[z];
 if(!z&&/^Z10-.*-CAR-/.test(String(ubicacion).toUpperCase()))return "camion";
 return "almacen";
}
const ORDEN_GRUPO={almacen:0,camion:1,devolucion:2};

// Agrupa las líneas del inventario por ubicación (una ubicación puede tener varios lotes).
// Marca caducados respecto a «hoy» y la ubicación prevista en la carga.
export function prepararFicha(data,{ubicacionCarga="",hoy=new Date()}={}){
 const hoyIso=new Date(hoy.getTime()-hoy.getTimezoneOffset()*60000).toISOString().slice(0,10);
 const prevista=String(ubicacionCarga||"").trim().toUpperCase();
 const grupos=new Map();
 for(const l of Array.isArray(data?.lineas)?data.lineas:[]){
  const ubicacion=String(l?.ubicacion||"SIN UBICACIÓN").trim().toUpperCase();
  if(!grupos.has(ubicacion))grupos.set(ubicacion,{ubicacion,zona:String(l?.zona||""),grupo:grupoDeZona(l?.zona,ubicacion),total:0,lotes:[],prevista:ubicacion===prevista});
  const g=grupos.get(ubicacion);
  const cad=String(l?.caducidad||"").slice(0,10);
  g.total+=num(l?.cantidad);
  g.lotes.push({lote:String(l?.lote||""),caducidad:cad,caducado:Boolean(cad)&&cad<hoyIso,cantidad:num(l?.cantidad)});
 }
 const ubicaciones=[...grupos.values()].sort((a,b)=>Number(b.prevista)-Number(a.prevista)||ORDEN_GRUPO[a.grupo]-ORDEN_GRUPO[b.grupo]||a.ubicacion.localeCompare(b.ubicacion,"es",{numeric:true}));
 const suma=g=>ubicaciones.filter(u=>u.grupo===g).reduce((t,u)=>t+u.total,0);
 return {
  sku:String(data?.sku||""),descripcion:String(data?.descripcion||""),unidad:String(data?.unidad||""),
  total:num(data?.total),enAlmacen:suma("almacen"),enCamiones:suma("camion"),devoluciones:suma("devolucion"),fecha:fechaInventario(data?.inventario),hayInventario:Boolean(data?.inventario),
  ubicaciones,previstaEnInventario:!prevista||ubicaciones.some(u=>u.prevista)
 };
}

export function htmlFicha(f,product={}){
 const unidad=f.unidad||product.unit||"";
 const cabecera='<div class="cc-ficha-sku">'+esc(f.sku||product.sku)+'</div>'+
  '<h3>'+esc(f.descripcion||product.description||"Artículo")+'</h3>';
 if(!f.hayInventario){
  return cabecera+'<p class="cc-ficha-aviso">No hay ningún inventario de este almacén subido en INVENTA.</p>';
 }
 const u=unidad?' <small>'+esc(unidad)+'</small>':"";
 const resumen='<div class="cc-ficha-total"><span>En almacén</span><strong>'+esc(cantidad(f.enAlmacen))+u+'</strong></div>'+
  '<dl class="cc-ficha-desglose">'+
   '<div><dt>En camiones (zona de carga)</dt><dd>'+esc(cantidad(f.enCamiones))+'</dd></div>'+
   '<div><dt>Devoluciones, mermas y liquidación</dt><dd>'+esc(cantidad(f.devoluciones))+'</dd></div>'+
   '<div class="cc-ficha-desglose-total"><dt>Total en el inventario del ERP</dt><dd>'+esc(cantidad(f.total))+'</dd></div>'+
  '</dl>'+
  '<p class="cc-ficha-fecha">Según el inventario del '+esc(f.fecha||"—")+'. No es stock en tiempo real.</p>';
 if(!f.ubicaciones.length){
  return cabecera+resumen+'<p class="cc-ficha-aviso">Este artículo no aparece en ese inventario.</p>';
 }
 const aviso=product.location&&!f.previstaEnInventario
  ?'<p class="cc-ficha-aviso">La ubicación de la hoja ('+esc(product.location)+') no aparece en el inventario.</p>':"";
 const fila=u=>'<li class="cc-ficha-ubic'+(u.prevista?" cc-ficha-ubic--prevista":"")+(u.grupo!=="almacen"?" cc-ficha-ubic--fuera":"")+'">'+
  '<div class="cc-ficha-ubic-cab"><b>'+esc(u.ubicacion)+'</b>'+(u.prevista?'<span class="cc-ficha-tag">En la hoja</span>':"")+
  '<strong>'+esc(cantidad(u.total))+'</strong></div>'+
  '<ul class="cc-ficha-lotes">'+u.lotes.map(l=>'<li'+(l.caducado?' class="cc-ficha-caducado"':"")+'>'+
   '<span>'+(l.lote?"Lote "+esc(l.lote):"Sin lote")+'</span>'+
   '<span>'+(l.caducidad?(l.caducado?"Caducado ":"Cad. ")+esc(fecha(l.caducidad)):"")+'</span>'+
   '<span>'+esc(cantidad(l.cantidad))+'</span></li>').join("")+'</ul></li>';
 // En almacén, a la vista. Camiones y devoluciones, plegados para no tapar lo que hay en estanterías.
 const enAlmacen=f.ubicaciones.filter(u=>u.grupo==="almacen"||u.prevista);
 const plegado=(grupo,titulo)=>{
  const lista=f.ubicaciones.filter(u=>u.grupo===grupo&&!u.prevista);
  return lista.length?'<details class="cc-ficha-plegado"><summary>'+esc(titulo)+' ('+lista.length+' ubicaci'+(lista.length===1?"ón":"ones")+')</summary><ul class="cc-ficha-lista">'+lista.map(fila).join("")+'</ul></details>':"";
 };
 return cabecera+resumen+aviso+
  (enAlmacen.length?'<ul class="cc-ficha-lista">'+enAlmacen.map(fila).join("")+'</ul>':'<p class="cc-ficha-aviso">No hay existencias en estanterías según el inventario.</p>')+
  plegado("camion","Ver ubicaciones en camiones")+plegado("devolucion","Ver devoluciones, mermas y liquidación");
}

// Apartado de la ficha para cambiar el nombre que se ve al revisar (solo administrador).
function ponerNombre(caja,product,nombres,alCambiarNombre){
 const pintar=()=>{
  const propio=nombres.propio(product);
  caja.innerHTML=(propio?'<p>En la revisión sale como <b>'+esc(propio)+'</b></p>':"")+
   (nombres.editable?'<button type="button" class="cc-nombre-abrir">✎ Cambiar nombre</button>':"");
  const abrir=caja.querySelector(".cc-nombre-abrir");
  if(abrir)abrir.onclick=editar;
 };
 const editar=()=>{
  const propio=nombres.propio(product);
  caja.innerHTML='<form><label>Nombre en la revisión<input type="text" maxlength="80" autocomplete="off" autocapitalize="characters" value="'+esc(propio||String(product.description||"").split("**?**").join(" ").replace(/\s+/g," ").trim())+'"></label>'+
   '<p class="cc-ficha-aviso" role="alert" hidden></p><button type="submit" class="cc-nombre-guardar">Guardar nombre</button>'+
   (propio?'<button type="button" class="cc-nombre-original">Volver al nombre original</button>':"")+'</form>';
  const campo=caja.querySelector("input"),aviso=caja.querySelector("[role=alert]"),botones=caja.querySelectorAll("button");
  const guardar=async valor=>{
   botones.forEach(b=>{b.disabled=true;});aviso.hidden=true;
   try{await nombres.guardar(product,valor);pintar();alCambiarNombre?.();}
   catch(error){aviso.textContent=mensajeError(error);aviso.hidden=false;botones.forEach(b=>{b.disabled=false;});}
  };
  caja.querySelector("form").onsubmit=e=>{
   e.preventDefault();
   if(campo.value.trim().length<2){aviso.textContent="Escribe el nombre.";aviso.hidden=false;return;}
   void guardar(campo.value);
  };
  const original=caja.querySelector(".cc-nombre-original");
  if(original)original.onclick=()=>void guardar("");
  campo.focus();
 };
 pintar();
}

// Abre la ficha en un diálogo. consultar(sku) devuelve el JSON de visura_ficha_articulo.
export function crearFichaArticulo({client,almacen="COR_01_COR",consultar=null,nombres=null}={}){
 const pedir=consultar||(async sku=>{
  const {data,error}=await client.rpc("visura_ficha_articulo",{p_almacen:almacen,p_sku:sku});
  if(error)throw error;return data;
 });
 return async function abrir(product,{alCambiarNombre=null}={}){
  const sku=String(product?.sku||"").trim();
  if(!sku)return;
  const dlg=document.createElement("dialog");dlg.className="cc-pick cc-ficha";
  dlg.setAttribute("aria-label","Ficha de "+sku);
  dlg.innerHTML='<div class="cc-ficha-cuerpo"><div class="cc-ficha-sku">'+esc(sku)+'</div><h3>'+esc(product.description||"Artículo")+'</h3>'+
   '<p class="cc-ficha-cargando">Consultando inventario…</p></div><div class="cc-nombre"></div><button type="button" class="p3-cancel">Cerrar</button>';
  dlg.querySelector(".p3-cancel").onclick=()=>dlg.close();
  dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close();});
  dlg.addEventListener("close",()=>dlg.remove(),{once:true});
  if(nombres)ponerNombre(dlg.querySelector(".cc-nombre"),product,nombres,alCambiarNombre);
  document.body.append(dlg);dlg.showModal();
  const cuerpo=dlg.querySelector(".cc-ficha-cuerpo");
  try{
   const data=await pedir(sku);
   if(!dlg.isConnected)return;
   cuerpo.innerHTML=htmlFicha(prepararFicha(data,{ubicacionCarga:product.location}),product);
  }catch(error){
   if(!dlg.isConnected)return;
   const sinPermiso=String(error?.code||"")==="42501"||/SIN_AUTORIZACION/.test(String(error?.message||""));
   cuerpo.querySelector(".cc-ficha-cargando").outerHTML='<p class="cc-ficha-aviso">'+
    (sinPermiso?"Tu usuario no tiene acceso a este almacén.":"No se ha podido consultar el inventario (¿sin conexión?).")+'</p>';
  }
 };
}
