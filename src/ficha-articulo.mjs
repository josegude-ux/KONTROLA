// VISURA PREPARA · Ficha de artículo dentro de Control de Cargas (verificación).
// Al tocar un artículo se ven sus ubicaciones y existencias según el último
// «Diario de inventario físico de almacén» del ERP subido en INVENTA.
// SOLO LECTURA (RPC visura_ficha_articulo): es una foto del día del diario, no stock en tiempo real.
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

// Agrupa las líneas del inventario por ubicación (una ubicación puede tener varios lotes).
// Marca caducados respecto a «hoy» y la ubicación prevista en la carga.
export function prepararFicha(data,{ubicacionCarga="",hoy=new Date()}={}){
 const hoyIso=new Date(hoy.getTime()-hoy.getTimezoneOffset()*60000).toISOString().slice(0,10);
 const prevista=String(ubicacionCarga||"").trim().toUpperCase();
 const grupos=new Map();
 for(const l of Array.isArray(data?.lineas)?data.lineas:[]){
  const ubicacion=String(l?.ubicacion||"SIN UBICACIÓN").trim().toUpperCase();
  if(!grupos.has(ubicacion))grupos.set(ubicacion,{ubicacion,zona:String(l?.zona||""),total:0,lotes:[],prevista:ubicacion===prevista});
  const g=grupos.get(ubicacion);
  const cad=String(l?.caducidad||"").slice(0,10);
  g.total+=num(l?.cantidad);
  g.lotes.push({lote:String(l?.lote||""),caducidad:cad,caducado:Boolean(cad)&&cad<hoyIso,cantidad:num(l?.cantidad)});
 }
 const ubicaciones=[...grupos.values()].sort((a,b)=>Number(b.prevista)-Number(a.prevista)||a.ubicacion.localeCompare(b.ubicacion,"es",{numeric:true}));
 return {
  sku:String(data?.sku||""),descripcion:String(data?.descripcion||""),unidad:String(data?.unidad||""),
  total:num(data?.total),fecha:fechaInventario(data?.inventario),hayInventario:Boolean(data?.inventario),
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
 const resumen='<div class="cc-ficha-total"><span>Existencias</span><strong>'+esc(cantidad(f.total))+(unidad?' <small>'+esc(unidad)+'</small>':"")+'</strong></div>'+
  '<p class="cc-ficha-fecha">Según el inventario del '+esc(f.fecha||"—")+'. No es stock en tiempo real.</p>';
 if(!f.ubicaciones.length){
  return cabecera+resumen+'<p class="cc-ficha-aviso">Este artículo no aparece en ese inventario.</p>';
 }
 const aviso=product.location&&!f.previstaEnInventario
  ?'<p class="cc-ficha-aviso">La ubicación de la hoja ('+esc(product.location)+') no aparece en el inventario.</p>':"";
 const filas=f.ubicaciones.map(u=>'<li class="cc-ficha-ubic'+(u.prevista?" cc-ficha-ubic--prevista":"")+'">'+
  '<div class="cc-ficha-ubic-cab"><b>'+esc(u.ubicacion)+'</b>'+(u.prevista?'<span class="cc-ficha-tag">En la hoja</span>':"")+
  '<strong>'+esc(cantidad(u.total))+'</strong></div>'+
  '<ul class="cc-ficha-lotes">'+u.lotes.map(l=>'<li'+(l.caducado?' class="cc-ficha-caducado"':"")+'>'+
   '<span>'+(l.lote?"Lote "+esc(l.lote):"Sin lote")+'</span>'+
   '<span>'+(l.caducidad?(l.caducado?"Caducado ":"Cad. ")+esc(fecha(l.caducidad)):"")+'</span>'+
   '<span>'+esc(cantidad(l.cantidad))+'</span></li>').join("")+'</ul></li>').join("");
 return cabecera+resumen+aviso+'<ul class="cc-ficha-lista">'+filas+'</ul>';
}

// Abre la ficha en un diálogo. consultar(sku) devuelve el JSON de visura_ficha_articulo.
export function crearFichaArticulo({client,almacen="COR_01_COR",consultar=null}={}){
 const pedir=consultar||(async sku=>{
  const {data,error}=await client.rpc("visura_ficha_articulo",{p_almacen:almacen,p_sku:sku});
  if(error)throw error;return data;
 });
 return async function abrir(product){
  const sku=String(product?.sku||"").trim();
  if(!sku)return;
  const dlg=document.createElement("dialog");dlg.className="cc-pick cc-ficha";
  dlg.setAttribute("aria-label","Ficha de "+sku);
  dlg.innerHTML='<div class="cc-ficha-cuerpo"><div class="cc-ficha-sku">'+esc(sku)+'</div><h3>'+esc(product.description||"Artículo")+'</h3>'+
   '<p class="cc-ficha-cargando">Consultando inventario…</p></div><button type="button" class="p3-cancel">Cerrar</button>';
  dlg.querySelector(".p3-cancel").onclick=()=>dlg.close();
  dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close();});
  dlg.addEventListener("close",()=>dlg.remove(),{once:true});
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
