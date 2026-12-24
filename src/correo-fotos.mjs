// VISURA PREPARA · Enviar por correo las cargas con sus fotos (0.3.137, pedido por Jose el 24/12).
// Se prepara UN PDF y se abre el menú de compartir del aparato (Mail). La app no envía nada por su
// cuenta: quien lo usa revisa el correo, pone el destinatario y lo manda. Sin cambios en el servidor.
import {fechaHora} from "./incidencias-recepcion.mjs";

const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// La mayoría de los correos rechaza adjuntos de más de 20-25 MB.
export const MAX_BYTES=15*1024*1024;
const plural=(n,uno,varios)=>n+" "+(n===1?uno:varios);
const fechaEs=f=>/^\d{4}-\d{2}-\d{2}/.test(String(f||""))?String(f).slice(0,10).split("-").reverse().join("/"):String(f||"");
export const tituloFoto=f=>f.linea===null||f.linea===undefined?"Palés":(f.descripcion||f.sku||"Artículo");

// La letra del PDF no tiene todos los signos: lo que no se puede escribir se simplifica o sale «?».
function textoImprimible(texto,font){
 return [...String(texto??"").replace(/\s+/g," ").trim()].map(c=>{
  try{font.encodeText(c);return c;}
  catch{const base=c.normalize("NFD").replace(/[\u0300-\u036f]/g,"");try{font.encodeText(base);return base;}catch{return "?";}}
 }).join("");
}
// Fotos del servidor agrupadas por carga, con las cargas más recientes primero.
export function agruparPorCarga(fotos){
 const m=new Map();
 for(const f of fotos){if(!m.has(f.codigo))m.set(f.codigo,[]);m.get(f.codigo).push(f);}
 for(const l of m.values())l.sort((a,b)=>String(a.creada_en).localeCompare(String(b.creada_en)));
 return [...m].map(([codigo,lista])=>({codigo,fotos:lista})).sort((a,b)=>b.codigo.localeCompare(a.codigo));
}
export function asuntoCorreo(cargas){
 return cargas.length===1?"Fotos de la carga "+cargas[0].codigo:"Fotos de "+cargas.length+" cargas";
}
export function cuerpoCorreo(cargas){
 return "Se adjunta un PDF con las fotos de la revisión de "+(cargas.length===1?"esta carga":"estas cargas")+":\n\n"+
  cargas.map(c=>"- "+c.codigo+(c.matricula?" · "+c.matricula:"")+" · "+plural(c.fotos.length,"foto","fotos")+(c.incidencias?.length?" · "+plural(c.incidencias.length,"incidencia","incidencias"):"")).join("\n");
}
export function nombrePdf(cargas,hoy=new Date()){
 const dia=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Madrid"}).format(hoy);
 return cargas.length===1?"Fotos_"+cargas[0].codigo+".pdf":"Fotos_"+cargas.length+"_cargas_"+dia+".pdf";
}

// cargas: [{codigo,matricula,fecha,preparador,incidencias:[texto],fotos:[{...,bytes}]}]. Cada carga empieza hoja.
export async function generarPdfFotos(cargas,{pdfLib=null}={}){
 const {PDFDocument,StandardFonts,rgb}=pdfLib||await import("../vendor/pdf-lib.min.mjs");
 const doc=await PDFDocument.create();doc.setTitle(asuntoCorreo(cargas));doc.setCreator("VISURA PREPARA");
 const normal=await doc.embedFont(StandardFonts.Helvetica),negrita=await doc.embedFont(StandardFonts.HelveticaBold);
 const W=595.28,H=841.89,M=36,HUECO=14,ANCHO=(W-2*M-HUECO)/2,ALTO=195,PIE=30;
 const azul=rgb(.04,.15,.28),gris=rgb(.35,.42,.5);
 const partir=(texto,font,size,ancho,max)=>{
  const out=[];let linea="";
  for(let p of textoImprimible(texto,font).split(/\s+/).filter(Boolean)){
   while(font.widthOfTextAtSize(p,size)>ancho)p=p.slice(0,-1);
   const sig=linea?linea+" "+p:p;
   if(font.widthOfTextAtSize(sig,size)<=ancho)linea=sig;else{out.push(linea);linea=p;}
  }
  if(linea)out.push(linea);
  return max&&out.length>max?[...out.slice(0,max-1),out[max-1]+"..."]:out;
 };
 for(const c of cargas){
  let page=doc.addPage([W,H]),y=H-M;
  const nueva=()=>{page=doc.addPage([W,H]);y=H-M-14;page.drawText(c.codigo+" (sigue)",{x:M,y,size:11,font:negrita,color:gris});y-=14;};
  const texto=(t,font,size,color)=>{for(const l of partir(t,font,size,W-2*M)){if(y-size*1.35<M)nueva();y-=size*1.35;page.drawText(l,{x:M,y,size,font,color});}};
  texto(c.codigo+(c.matricula?"  -  "+c.matricula:""),negrita,20,azul);
  const datos=[c.fecha&&"Fecha: "+fechaEs(c.fecha),c.preparador&&"Preparador: "+c.preparador].filter(Boolean).join("   ");
  if(datos)texto(datos,normal,11,gris);
  y-=4;
  if(c.incidencias?.length){texto("Incidencias",negrita,12,azul);for(const i of c.incidencias)texto("- "+i,normal,10.5,rgb(.55,.23,.14));}
  else if(c.incidencias)texto("Sin incidencias anotadas",normal,10.5,gris);
  y-=10;
  for(let i=0;i<c.fotos.length;i+=2){
   if(y-ALTO-PIE<M)nueva();
   for(const [col,f] of c.fotos.slice(i,i+2).entries()){
    const img=await doc.embedJpg(f.bytes),k=Math.min(ANCHO/img.width,ALTO/img.height),w=img.width*k,h=img.height*k,x=M+col*(ANCHO+HUECO);
    page.drawImage(img,{x:x+(ANCHO-w)/2,y:y-h,width:w,height:h});
    const t=partir(tituloFoto(f),negrita,9.5,ANCHO,1)[0]||"";
    page.drawText(t,{x,y:y-ALTO-11,size:9.5,font:negrita,color:azul});
    page.drawText(textoImprimible(fechaHora(f.creada_en),normal),{x,y:y-ALTO-22,size:8.5,font:normal,color:gris});
   }
   y-=ALTO+PIE+6;
  }
 }
 return doc.save();
}

// Ventana: elegir cargas → preparar el PDF → enviarlo. Son dos toques a propósito: el iPhone solo deja
// abrir el menú de compartir justo después de un toque, y las fotos tardan en descargarse.
// datosDe(codigo) → {matricula,fecha,preparador,incidencias} · marcadas: códigos elegidos de entrada.
export function abrirCorreoFotos({fotos,datosDe,marcadas=[],nav=globalThis.navigator}){
 const dlg=document.createElement("dialog");dlg.className="cc-pick cc-fotos-dlg cc-correo-dlg";
 let grupos=null,elegidas=new Set(),mensaje="Buscando cargas con fotos…",error=false,ocupado=false,listo=null;
 const elegidos=()=>(grupos||[]).filter(g=>elegidas.has(g.codigo));
 function pintar(){
  const sel=elegidos(),n=sel.reduce((t,g)=>t+g.fotos.length,0),sinGuardar=sel.reduce((t,g)=>t+fotos.pendientes({id:g.codigo}).length,0);
  const scroll=dlg.querySelector(".cc-correo-lista")?.scrollTop||0;
  dlg.innerHTML='<h3>Enviar fotos por correo</h3>'+
   (grupos?.length?'<div class="cc-correo-lista">'+grupos.map(g=>{const d=datosDe(g.codigo)||{};
    return '<label><input type="checkbox" data-carga="'+esc(g.codigo)+'"'+(elegidas.has(g.codigo)?" checked":"")+(ocupado?" disabled":"")+'><span><b>'+esc(g.codigo)+'</b><small>'+esc([d.matricula,plural(g.fotos.length,"foto","fotos")].filter(Boolean).join(" · "))+'</small></span></label>';}).join("")+'</div>':"")+
   (sinGuardar?'<p class="cc-err-aviso">⚠ '+plural(sinGuardar,"foto sin guardar no irá","fotos sin guardar no irán")+' en el correo.</p>':"")+
   '<p class="cc-fotos-msg'+(error?" cc-err-aviso":"")+'" role="status">'+esc(mensaje)+'</p>'+
   (listo?(listo.compartir?'<button type="button" class="cc-foto-hacer" data-enviar>✉ Abrir en el correo</button>':"")+'<button type="button" data-bajar>Descargar PDF</button>'
    :grupos?.length?'<button type="button" class="cc-foto-hacer" data-preparar'+(ocupado||!sel.length?" disabled":"")+'>'+(ocupado?"Preparando…":"Preparar PDF · "+plural(sel.length,"carga","cargas")+", "+plural(n,"foto","fotos"))+'</button>':"")+
   '<button type="button" class="p3-cancel" data-cerrar>Cerrar</button>';
  const lista=dlg.querySelector(".cc-correo-lista");if(lista)lista.scrollTop=scroll;
  dlg.querySelectorAll("[data-carga]").forEach(i=>i.onchange=()=>{i.checked?elegidas.add(i.dataset.carga):elegidas.delete(i.dataset.carga);listo=null;mensaje="";error=false;pintar();});
  dlg.querySelector("[data-preparar]")?.addEventListener("click",()=>void preparar());
  dlg.querySelector("[data-enviar]")?.addEventListener("click",()=>void enviar());
  dlg.querySelector("[data-bajar]")?.addEventListener("click",bajar);
  dlg.querySelector("[data-cerrar]").onclick=()=>dlg.close();
 }
 async function preparar(){
  if(ocupado)return;
  ocupado=true;error=false;mensaje="Descargando las fotos…";pintar();
  try{
   const cargas=[];let bytes=0;
   for(const g of elegidos()){
    const con=[];
    for(const f of g.fotos){
     const b=new Uint8Array(await (await fotos.archivo(f)).arrayBuffer());bytes+=b.length;
     if(bytes>MAX_BYTES)throw Error("Son demasiadas fotos para un solo correo. Elige menos cargas y envíalas en varios.");
     con.push({...f,bytes:b});
    }
    cargas.push({codigo:g.codigo,...(await datosDe(g.codigo,true)||{}),fotos:con});
   }
   const file=new File([await generarPdfFotos(cargas)],nombrePdf(cargas),{type:"application/pdf"});
   const compartir=typeof nav?.share==="function"&&(typeof nav.canShare!=="function"||nav.canShare({files:[file]}));
   listo={file,cargas,compartir};
   mensaje="PDF preparado ("+(file.size/1048576).toLocaleString("es-ES",{maximumFractionDigits:1})+" MB). "+(compartir?"En el menú que se abre, elige Mail y pon el destinatario.":"Descárgalo y adjúntalo a tu correo.");
  }catch(e){error=true;mensaje="No se ha podido preparar. "+String(e?.message||e);}
  ocupado=false;pintar();
 }
 async function enviar(){
  try{await nav.share({files:[listo.file],title:asuntoCorreo(listo.cargas),text:cuerpoCorreo(listo.cargas)});}
  catch(e){if(e?.name==="AbortError")return;error=true;mensaje="No se ha podido abrir el menú de compartir. Usa «Descargar PDF».";pintar();}
 }
 function bajar(){
  const url=URL.createObjectURL(listo.file),a=document.createElement("a");
  a.href=url;a.download=listo.file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 dlg.addEventListener("close",()=>dlg.remove(),{once:true});
 document.body.append(dlg);pintar();dlg.showModal();
 void (async()=>{
  try{
   grupos=agruparPorCarga(await fotos.listar());
   elegidas=new Set(marcadas.filter(c=>grupos.some(g=>g.codigo===c)));
   // Primero las cargas que se están viendo en la lista; después el resto de los últimos 14 días.
   grupos=[...grupos.filter(g=>elegidas.has(g.codigo)),...grupos.filter(g=>!elegidas.has(g.codigo))];
   mensaje=grupos.length?"":"Ninguna carga tiene fotos guardadas.";
  }catch(e){error=true;mensaje="No se han podido buscar las fotos. ¿Hay conexión?";}
  if(dlg.isConnected)pintar();
 })();
}
