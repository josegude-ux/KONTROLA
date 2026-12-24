// VISURA PREPARA · Fotos al revisar cargas (0.3.136, pedido por Jose el 24/12).
// Voluntarias: de los palés y de los artículos con error. Se guardan en el servidor (tabla
// visura_p3_fotos + carpeta privada visura-fotos-carga), se ven en todos los aparatos y caducan a los
// 14 días. Nada se guarda en localStorage: en iPhone se llena y deja la app sin sesión.
import {medidasFoto,fechaHora} from "./incidencias-recepcion.mjs";

export const BUCKET_FOTOS="visura-fotos-carga";
const LP=/^LP[0-9]{2}-[0-9]{4,6}$/;
const LADO_MAX=1280,CALIDAD=.7;
const COLUMNAS="id,codigo,linea,sku,descripcion,ruta,creada_por,creada_nombre,creada_en";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const admiteFotos=load=>LP.test(String(load?.id||""));
const red=e=>/Failed to fetch|fetch failed|network|timeout|Load failed|NetworkError/i.test(String(e?.message||e));
export function textoErrorFoto(e){
 const m=String(e?.message||e||"");
 if(/DEMASIADAS_FOTOS/.test(m))return "Esta carga ya tiene 12 fotos, que es el máximo.";
 if(/ESPACIO_FOTOS_LLENO/.test(m))return "El espacio para fotos del servidor está lleno. Avisa a Jose.";
 if(/CARGA_NO_REGISTRADA/.test(m))return "La carga todavía no está en el servidor.";
 if(/REVISION_CERRADA/.test(m))return "La revisión está cerrada: solo un responsable puede borrar fotos.";
 if(/SIN_AUTORIZACION|permission/i.test(m))return "No tienes permiso para esta acción.";
 if(/FOTO_ILEGIBLE/.test(m))return "No se ha podido leer la foto. Hazla otra vez.";
 if(red(e))return "Sin conexión.";
 return "No se pudo completar: "+m;
}
// Una foto es de un artículo si coincide el código (la hoja puede volver a subirse con otro orden).
// Un mismo código puede salir en dos líneas: con la hoja sin cambios manda la línea.
export function esDeLinea(foto,load,index){
 if(foto?.linea===null||foto?.linea===undefined)return false;
 const sku=String(load?.products?.[index]?.sku||"");
 if(String(foto.sku||"")!==sku)return false;
 if(foto.linea===index)return true;
 return String(load?.products?.[foto.linea]?.sku||"")!==sku;
}
// Qué falta por fotografiar al cerrar. No obliga: solo sirve para recordarlo.
export function faltanFotos(fotos,load,incidencias){
 return {pales:!fotos.some(f=>f.linea===null||f.linea===undefined),
  articulos:incidencias.filter(i=>!fotos.some(f=>esDeLinea(f,load,i)))};
}
// Reduce la foto a JPEG pequeño. Al volver a dibujarla se pierden los datos ocultos (ubicación, aparato).
async function reducir(file){
 let img;
 try{img=await createImageBitmap(file);}
 catch{
  const url=URL.createObjectURL(file);
  try{img=new Image();img.src=url;await img.decode();}catch{throw Error("FOTO_ILEGIBLE");}finally{URL.revokeObjectURL(url);}
 }
 const {ancho,alto}=medidasFoto(img.width,img.height,LADO_MAX);
 const canvas=document.createElement("canvas");canvas.width=ancho;canvas.height=alto;
 canvas.getContext("2d").drawImage(img,0,0,ancho,alto);img.close?.();
 const blob=await new Promise(r=>canvas.toBlob(r,"image/jpeg",CALIDAD));
 canvas.width=canvas.height=0;
 if(!blob)throw Error("FOTO_ILEGIBLE");
 return blob;
}

// Fotos aún sin subir, por usuario. Vive mientras la app esté abierta, aunque se salga de Control de Cargas.
const SIN_SUBIR=new Map();
let ultimaLimpieza=0;

export function crearFotos({client,userId,revisor=false,almacen="COR_01_COR",avisar=()=>{},reducirFoto=reducir}){
 if(!SIN_SUBIR.has(userId))SIN_SUBIR.set(userId,new Map());
 const cola=SIN_SUBIR.get(userId);
 const cache=new Map();// codigo → fotos del servidor
 let onCambio=()=>{},dialogo=null;
 const cambio=()=>{onCambio();dialogo?.pintar();};
 const consulta=()=>client.from("visura_p3_fotos").select(COLUMNAS).eq("almacen",almacen).is("borrada_en",null).not("subida_en","is",null).gt("caduca_en",new Date().toISOString());

 async function descargar(codigos){
  const lista=[...new Set([].concat(codigos))].filter(c=>LP.test(c));
  for(let i=0;i<lista.length;i+=100){
   const parte=lista.slice(i,i+100);
   const {data,error}=await consulta().in("codigo",parte).order("creada_en").limit(1000);
   if(error)throw error;
   for(const c of parte)cache.set(c,(data||[]).filter(f=>f.codigo===c));
  }
  cambio();
 }
 // Lo del servidor más lo que este aparato aún no ha podido subir.
 const pendientes=load=>[...cola.values()].filter(p=>p.codigo===load.id);
 const local=load=>[...(cache.get(load.id)||[]),...pendientes(load)];
 const deLinea=(load,index)=>local(load).filter(f=>esDeLinea(f,load,index));

 async function subir(p){
  if(p.subiendo)return;
  p.subiendo=true;p.error="";cambio();
  try{
   const {data:ruta,error}=await client.rpc("visura_p3_foto_reservar",{p_id:p.id,p_almacen:almacen,p_codigo:p.codigo,p_linea:p.linea,p_sku:p.sku,p_descripcion:p.descripcion});
   if(error)throw error;
   const {error:e2}=await client.storage.from(BUCKET_FOTOS).upload(ruta,p.blob,{contentType:"image/jpeg",upsert:false});
   // Si un intento anterior llegó a subirla, solo queda confirmarla.
   if(e2&&!/already exists|duplicate/i.test(String(e2.message||"")))throw e2;
   const {error:e3}=await client.rpc("visura_p3_foto_confirmar",{p_id:p.id});
   if(e3)throw e3;
   cache.set(p.codigo,[...(cache.get(p.codigo)||[]).filter(f=>f.id!==p.id),{id:p.id,codigo:p.codigo,linea:p.linea,sku:p.sku,descripcion:p.descripcion,ruta,creada_por:userId,creada_nombre:"",creada_en:p.creada_en,url:p.url}]);
   cola.delete(p.id);
  }catch(e){
   p.error=textoErrorFoto(e);p.definitivo=!red(e);
   avisar("La foto de "+p.codigo+" no se ha guardado. "+p.error);
  }finally{p.subiendo=false;cambio();}
 }
 // Vuelve a intentar solo las que fallaron por la conexión.
 function reintentar(){for(const p of cola.values())if(!p.subiendo&&p.error&&!p.definitivo)void subir(p);}
 async function anadir(load,linea,file){
  const prod=linea===null?null:load.products[linea];
  // Se apunta antes de reducirla: así cuenta como «sin guardar» desde el primer momento.
  const p={id:crypto.randomUUID(),codigo:load.id,linea,sku:String(prod?.sku||"").slice(0,60),descripcion:String(prod?.description||"").slice(0,300),
   blob:null,url:"",creada_en:new Date().toISOString(),error:"",pendiente:true,subiendo:true};
  cola.set(p.id,p);cambio();
  try{p.blob=await reducirFoto(file);}catch(e){cola.delete(p.id);cambio();avisar(textoErrorFoto(e));return;}
  p.url=globalThis.URL?.createObjectURL?.(p.blob)||"";p.subiendo=false;
  await subir(p);
 }
 // El selector vive fuera de la pantalla: esta se repinta sola y se perdería la foto con la cámara abierta.
 function hacerFoto(load,linea=null){
  const input=document.createElement("input");
  input.type="file";input.accept="image/*";input.setAttribute("capture","environment");input.hidden=true;
  document.querySelectorAll("input[data-foto-carga]").forEach(n=>n.remove());
  input.dataset.fotoCarga="";
  input.onchange=()=>{const file=input.files?.[0];input.remove();if(file)void anadir(load,linea,file);};
  document.body.append(input);input.click();
 }
 async function borrar(foto){
  if(foto.pendiente){cola.delete(foto.id);cambio();return;}
  const {error}=await client.rpc("visura_p3_foto_borrar",{p_id:foto.id});
  if(error)throw error;
  cache.set(foto.codigo,(cache.get(foto.codigo)||[]).filter(f=>f.id!==foto.id));cambio();
  void limpiar(true);
 }
 // Retira del servidor los archivos caducados (14 días) o borrados. El servidor no permite retirar otros.
 async function limpiar(ya=false){
  if(!ya&&Date.now()-ultimaLimpieza<6*3600*1000)return;
  ultimaLimpieza=Date.now();
  try{
   const ahora=new Date(),ayer=new Date(ahora-24*3600*1000);
   const {data,error}=await client.from("visura_p3_fotos").select("ruta").eq("almacen",almacen).eq("archivo_retirado",false)
    .or("caduca_en.lte."+ahora.toISOString()+",borrada_en.not.is.null,and(subida_en.is.null,creada_en.lt."+ayer.toISOString()+")").limit(500);
   if(error||!data?.length)return;
   const {error:e2}=await client.storage.from(BUCKET_FOTOS).remove(data.map(f=>f.ruta));
   if(!e2)await client.rpc("visura_p3_fotos_limpiar",{p_almacen:almacen});
  }catch{/* se repetirá en la próxima apertura */}
 }
 // Todas las fotos vigentes (para el correo) y el archivo de una de ellas.
 async function listar(){
  const {data,error}=await consulta().order("creada_en",{ascending:false}).limit(1000);
  if(error)throw error;return data||[];
 }
 async function archivo(foto){
  const {data,error}=await client.storage.from(BUCKET_FOTOS).download(foto.ruta);
  if(error||!data)throw Error("Falta descargar una foto de "+foto.codigo+". ¿Hay conexión?");
  return data;
 }
 async function ponerEnlaces(fotos){
  const faltan=fotos.filter(f=>f.ruta&&!f.url);
  if(!faltan.length)return;
  const {data,error}=await client.storage.from(BUCKET_FOTOS).createSignedUrls(faltan.map(f=>f.ruta),3600);
  if(error)throw error;
  for(const d of data||[]){const f=faltan.find(x=>x.ruta===d.path);if(f&&d.signedUrl)f.url=d.signedUrl;}
 }

 // Ventana con las fotos de la carga. soloVer: al volver el camión, para no mezclar fotos de la vuelta.
 function abrir(load,{soloVer=false,cerrada=false}={}){
  const dlg=document.createElement("dialog");dlg.className="cc-pick cc-fotos-dlg";
  let grande=null,mensaje="Cargando fotos…";
  const titulo=f=>f.linea===null||f.linea===undefined?"Palés":(f.descripcion||f.sku||"Artículo");
  const pie=f=>f.pendiente?(f.subiendo?"Subiendo…":"⚠ Sin guardar. "+f.error):fechaHora(f.creada_en)+(f.creada_nombre?" · "+f.creada_nombre:"");
  const img=(f,clase)=>f.url?'<img class="'+clase+'" src="'+esc(f.url)+'" alt="'+esc("Foto: "+titulo(f))+'">':'<span class="cc-foto-hueco">📷</span>';
  function pintar(){
   const fotos=local(load),f=grande&&fotos.find(x=>x.id===grande);
   if(!f)grande=null;
   if(f){
    const puede=f.pendiente?!f.subiendo:!soloVer&&(revisor||(f.creada_por===userId&&!cerrada));
    dlg.innerHTML='<h3>'+esc(titulo(f))+'</h3><p>'+esc(pie(f))+'</p>'+img(f,"cc-foto-grande")+'<p class="cc-err-aviso" role="alert"></p>'+
     (f.pendiente&&!f.subiendo?'<button type="button" data-reintentar>Volver a intentarlo</button>':"")+
     (puede?'<button type="button" class="cc-foto-borrar" data-borrar>Borrar esta foto</button>':"")+
     '<button type="button" class="p3-cancel" data-volver>Volver a las fotos</button>';
    dlg.querySelector("[data-volver]").onclick=()=>{grande=null;pintar();};
    dlg.querySelector("[data-reintentar]")?.addEventListener("click",()=>void subir(f));
    dlg.querySelector("[data-borrar]")?.addEventListener("click",async e=>{
     if(!confirm("¿Borrar esta foto? No se puede recuperar."))return;
     e.target.disabled=true;
     try{await borrar(f);}catch(error){const a=dlg.querySelector(".cc-err-aviso");if(a)a.textContent=textoErrorFoto(error);if(e.target.isConnected)e.target.disabled=false;}
    });
    return;
   }
   dlg.innerHTML='<h3>Fotos · '+esc(load.id)+'</h3>'+
    (soloVer?"":'<p>Que no salgan personas. Se borran solas a los 14 días.</p><button type="button" class="cc-foto-hacer" data-hacer>📷 Hacer foto de los palés</button>')+
    (fotos.length?'<div class="cc-fotos-lista">'+fotos.map(x=>'<button type="button" class="cc-foto'+(x.pendiente&&!x.subiendo?" cc-foto--error":"")+'" data-ver="'+esc(x.id)+'">'+img(x,"cc-foto-mini")+'<b>'+esc(titulo(x))+'</b><small>'+esc(pie(x))+'</small></button>').join("")+'</div>':"")+
    '<p class="cc-fotos-msg" role="status">'+esc(mensaje||(fotos.length?"":"Esta carga no tiene fotos."))+'</p>'+
    '<button type="button" class="p3-cancel">Cerrar</button>';
   dlg.querySelector("[data-hacer]")?.addEventListener("click",()=>hacerFoto(load));
   dlg.querySelectorAll("[data-ver]").forEach(b=>b.onclick=()=>{grande=b.dataset.ver;pintar();});
   dlg.querySelector(".p3-cancel").onclick=()=>dlg.close();
  }
  dlg.addEventListener("close",()=>{if(dialogo?.dlg===dlg)dialogo=null;dlg.remove();onCambio();},{once:true});
  document.body.append(dlg);dialogo={dlg,pintar};pintar();dlg.showModal();
  void (async()=>{
   try{await descargar(load.id);await ponerEnlaces(cache.get(load.id)||[]);mensaje="";}
   catch(e){mensaje="No se han podido cargar las fotos. "+textoErrorFoto(e);}
   if(dialogo?.dlg===dlg)pintar();
  })();
 }

 // Recordatorio al cerrar la revisión. Devuelve true para seguir con el cierre.
 async function avisoCierre(load,incidencias){
  let comprobado=true;
  try{await descargar(load.id);}catch{comprobado=false;}
  const {pales,articulos}=faltanFotos(local(load),load,incidencias),sinSubir=pendientes(load);
  if(!pales&&!articulos.length&&!sinSubir.length)return true;
  return new Promise(resolve=>{
   let seguir=false;
   const dlg=document.createElement("dialog");dlg.className="cc-pick cc-fotos-dlg";
   const nombre=i=>load.products[i]?.description||load.products[i]?.sku||"Artículo";
   dlg.innerHTML='<h3>'+(sinSubir.length?"Hay fotos sin guardar":"¿Hacer fotos antes de cerrar?")+'</h3>'+
    (sinSubir.length?'<p>'+(sinSubir.length===1?"1 foto todavía no ha":sinSubir.length+" fotos todavía no han")+' llegado al servidor. No cierres la app hasta que se guarden.</p><button type="button" data-ver-fotos>Ver las fotos</button>':"")+
    (comprobado?"":'<p>Sin conexión: puede que ya haya fotos hechas desde otro móvil.</p>')+
    (pales?'<p>No hay fotos de los palés.</p><button type="button" class="cc-foto-hacer" data-foto="">📷 Hacer foto de los palés</button>':"")+
    (articulos.length?'<p>Artículos con incidencia sin foto:</p>'+articulos.slice(0,5).map(i=>'<button type="button" data-foto="'+i+'">📷 '+esc(nombre(i))+'</button>').join("")+(articulos.length>5?'<p>Y '+(articulos.length-5)+' más.</p>':""):"")+
    '<button type="button" class="p3-cancel" data-seguir>Cerrar la revisión sin más fotos</button><button type="button" class="p3-cancel" data-cancelar>Cancelar</button>';
   dlg.querySelectorAll("[data-foto]").forEach(b=>b.onclick=()=>{hacerFoto(load,b.dataset.foto===""?null:Number(b.dataset.foto));dlg.close();});
   dlg.querySelector("[data-ver-fotos]")?.addEventListener("click",()=>{dlg.close();abrir(load);});
   dlg.querySelector("[data-seguir]").onclick=()=>{seguir=true;dlg.close();};
   dlg.querySelector("[data-cancelar]").onclick=()=>dlg.close();
   dlg.addEventListener("close",()=>{dlg.remove();resolve(seguir);},{once:true});
   document.body.append(dlg);dlg.showModal();
  });
 }
 return {descargar,listar,archivo,local,deLinea,pendientes,hacerFoto,anadir,abrir,avisoCierre,reintentar,limpiar,borrar,set onCambio(f){onCambio=f;}};
}
