// VISURA PREPARA · Enviar por correo las cargas del día con sus fotos (0.3.137, pedido por Jose el 24/12).
// 0.3.140 (Jose, 24/12): UN solo correo con TODAS las cargas del día, tengan fotos o no. El PDF empieza con
// la lista de todas (matrícula, preparador, revisión e incidencias) y sigue con las que tienen fotos.
// Se prepara UN PDF y se abre el menú de compartir del aparato (Mail). La app no envía nada por su
// cuenta: quien lo usa revisa el correo, pone el destinatario y lo manda. Sin cambios en el servidor.
import {fechaHora} from "./incidencias-recepcion.mjs";

const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// La mayoría de los correos rechaza adjuntos de más de 20-25 MB.
export const MAX_BYTES=15*1024*1024;
const plural=(n,uno,varios)=>n+" "+(n===1?uno:varios);
const fechaEs=f=>/^\d{4}-\d{2}-\d{2}/.test(String(f||""))?String(f).slice(0,10).split("-").reverse().join("/"):String(f||"");
const nombreDia=f=>new Intl.DateTimeFormat("es-ES",{timeZone:"UTC",weekday:"long",day:"2-digit",month:"2-digit"}).format(new Date(f+"T00:00:00Z"));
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
// Estado de la revisión física, como se lee en la lista.
export function textoRevision(r){
 if(!r)return "Sin datos";
 return r.cerrada?"Revisada":r.hechas>0?"A medias ("+r.hechas+"/"+r.total+")":"Sin revisar";
}
const unaFecha=cargas=>{const f=[...new Set(cargas.map(c=>c.fecha).filter(Boolean))];return f.length===1?f[0]:"";};
export function resumen(cargas){
 return {cargas:cargas.length,revisadas:cargas.filter(c=>c.revision?.cerrada).length,
  conIncidencias:cargas.filter(c=>c.incidencias?.length).length,conFotos:cargas.filter(c=>c.fotos.length).length};
}
const textoResumen=r=>[plural(r.cargas,"carga","cargas"),plural(r.revisadas,"revisada","revisadas"),r.conIncidencias+" con incidencias",r.conFotos+" con fotos"].join(" · ");
export function asuntoCorreo(cargas){
 const f=unaFecha(cargas);
 return cargas.length===1?"Carga "+cargas[0].codigo:"Cargas"+(f?" del "+fechaEs(f):"")+" ("+cargas.length+")";
}
// Con todas las cargas del día, el texto solo nombra las que tienen incidencias: el resto está en el PDF.
export function cuerpoCorreo(cargas){
 const con=cargas.filter(c=>c.incidencias?.length);
 return "Se adjunta un PDF con "+(cargas.length===1?"la carga "+cargas[0].codigo:"todas las cargas")+" y sus fotos.\n\n"+textoResumen(resumen(cargas))+
  (con.length?"\n\nCon incidencias:\n"+con.map(c=>"- "+c.codigo+(c.matricula?" · "+c.matricula:"")+" · "+plural(c.incidencias.length,"incidencia","incidencias")).join("\n"):"");
}
export function nombrePdf(cargas,hoy=new Date()){
 const dia=unaFecha(cargas)||new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Madrid"}).format(hoy);
 return cargas.length===1?"Carga_"+cargas[0].codigo+".pdf":"Cargas_"+dia+".pdf";
}

// cargas: [{codigo,matricula,fecha,destino,preparador,revision:{cerrada,hechas,total},incidencias:[texto],fotos:[{...,bytes}]}].
// Primero la lista de todas; después, cada carga con fotos empieza hoja.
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
 const rojo=rgb(.55,.23,.14);
 // Lista de todas las cargas. Con una sola carga y fotos, su hoja ya lo dice todo.
 if(cargas.length>1||!cargas[0]?.fotos.length){
  const COL=[["Carga",M,78],["Matrícula",M+82,72],["Preparador",M+158,142],["Revisión",M+304,98],["Incidencias",M+406,64],["Fotos",M+474,46]];
  let page,y;
  const cabecera=()=>{y-=14;for(const [t,x] of COL)page.drawText(t,{x,y,size:9,font:negrita,color:gris});y-=5;page.drawLine({start:{x:M,y},end:{x:W-M,y},thickness:.8,color:gris});};
  const hoja=()=>{page=doc.addPage([W,H]);y=H-M;};
  hoja();y-=20;page.drawText(textoImprimible(asuntoCorreo(cargas),negrita),{x:M,y,size:20,font:negrita,color:azul});
  y-=17;page.drawText(textoImprimible(textoResumen(resumen(cargas)),normal),{x:M,y,size:11,font:normal,color:gris});y-=4;
  const grupos=new Map();for(const c of cargas){const k=c.destino||"";if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(c);}
  for(const [destino,lista] of grupos){
   if(y-60<M)hoja();
   if(destino){y-=20;page.drawText(textoImprimible(destino+" ("+lista.length+")",negrita),{x:M,y,size:13,font:negrita,color:azul});}
   cabecera();
   for(const c of lista){
    const n=c.incidencias?.length||0;
    // Las incidencias se escriben aquí si la carga no tiene hoja propia con fotos.
    const detalle=n&&!c.fotos.length?c.incidencias.flatMap(i=>partir("- "+i,normal,9,W-2*M-14)):[];
    if(y-16-Math.min(detalle.length,3)*11.5<M){hoja();cabecera();}
    y-=14;
    const celdas=[c.codigo,c.matricula||"-",c.preparador||"Sin preparador",textoRevision(c.revision),n?String(n):"-",c.fotos.length?String(c.fotos.length):"-"];
    celdas.forEach((t,k)=>{const f=k===0||k===4&&n?negrita:normal;page.drawText(partir(t,f,9.5,COL[k][2],1)[0]||"-",{x:COL[k][1],y,size:9.5,font:f,color:k===4&&n?rojo:azul});});
    for(const l of detalle){if(y-11.5<M){hoja();cabecera();}y-=11.5;page.drawText(l,{x:M+14,y,size:9,font:normal,color:rojo});}
    y-=4;page.drawLine({start:{x:M,y},end:{x:W-M,y},thickness:.3,color:rgb(.8,.85,.9)});
   }
  }
 }
 for(const c of cargas.filter(c=>c.fotos.length)){
  let page=doc.addPage([W,H]),y=H-M;
  const nueva=()=>{page=doc.addPage([W,H]);y=H-M-14;page.drawText(c.codigo+" (sigue)",{x:M,y,size:11,font:negrita,color:gris});y-=14;};
  const texto=(t,font,size,color)=>{for(const l of partir(t,font,size,W-2*M)){if(y-size*1.35<M)nueva();y-=size*1.35;page.drawText(l,{x:M,y,size,font,color});}};
  texto(c.codigo+(c.matricula?"  -  "+c.matricula:""),negrita,20,azul);
  const datos=[c.fecha&&"Fecha: "+fechaEs(c.fecha),c.preparador&&"Preparador: "+c.preparador,c.revision&&textoRevision(c.revision)].filter(Boolean).join("   ");
  if(datos)texto(datos,normal,11,gris);
  y-=4;
  if(c.incidencias?.length){texto("Incidencias",negrita,12,azul);for(const i of c.incidencias)texto("- "+i,normal,10.5,rojo);}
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

// Muchas fotos en un solo correo: se hacen más pequeñas para que quepan todas.
async function encoger(bytes){
 const img=await createImageBitmap(new Blob([bytes],{type:"image/jpeg"})),k=Math.min(1,800/Math.max(img.width,img.height));
 const c=document.createElement("canvas");c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
 c.getContext("2d").drawImage(img,0,0,c.width,c.height);img.close?.();
 const b=await new Promise(ok=>c.toBlob(ok,"image/jpeg",.6));
 return b&&b.size<bytes.length?new Uint8Array(await b.arrayBuffer()):bytes;
}

// Ventana: elegir cargas → preparar el PDF → enviarlo. Son dos toques a propósito: el iPhone solo deja
// abrir el menú de compartir justo después de un toque, y las fotos tardan en descargarse.
// datosDe(codigo) → {matricula,fecha,destino,preparador,revision,incidencias} · diasDe() → {dias:[{dia,codigos}],elegido}:
// se abre con todas las cargas del último día trabajado, tengan fotos o no · actualizar(códigos): trae del servidor lo último de esas cargas.
export function abrirCorreoFotos({fotos,datosDe,diasDe,actualizar=null,nav=globalThis.navigator}){
 const dlg=document.createElement("dialog");dlg.className="cc-pick cc-fotos-dlg cc-correo-dlg";
 let grupos=null,conFotos=[],dias=[],dia="",elegidas=new Set(),mensaje="Buscando las cargas…",error=false,ocupado=false,listo=null;
 function elegirDia(d){
  dia=d;listo=null;error=false;mensaje="";
  const codigos=dias.find(x=>x.dia===d)?.codigos||[],conocidas=new Set(dias.flatMap(x=>x.codigos));
  elegidas=new Set(codigos);
  // Primero las del día; después, sin marcar, las que tienen fotos y ya no están en ningún día de la lista.
  grupos=[...codigos.map(codigo=>conFotos.find(g=>g.codigo===codigo)||{codigo,fotos:[]}),...conFotos.filter(g=>!conocidas.has(g.codigo))];
  if(!grupos.length)mensaje="No hay cargas para enviar.";
 }
 const elegidos=()=>(grupos||[]).filter(g=>elegidas.has(g.codigo));
 function pintar(){
  const sel=elegidos(),n=sel.reduce((t,g)=>t+g.fotos.length,0),sinGuardar=sel.reduce((t,g)=>t+fotos.pendientes({id:g.codigo}).length,0);
  const scroll=dlg.querySelector(".cc-correo-lista")?.scrollTop||0;
  dlg.innerHTML='<h3>Enviar cargas por correo</h3>'+
   (dias.length?'<label class="cc-correo-dia">Cargas del día<select data-dia'+(ocupado?" disabled":"")+'>'+dias.map(d=>'<option value="'+esc(d.dia)+'"'+(d.dia===dia?" selected":"")+'>'+esc(nombreDia(d.dia)+" · "+plural(d.codigos.length,"carga","cargas"))+'</option>').join("")+'</select></label>':"")+
   (grupos?.length?'<div class="cc-correo-lista">'+grupos.map(g=>{const d=datosDe(g.codigo)||{};
    return '<label><input type="checkbox" data-carga="'+esc(g.codigo)+'"'+(elegidas.has(g.codigo)?" checked":"")+(ocupado?" disabled":"")+'><span><b>'+esc(g.codigo)+'</b><small>'+esc([d.matricula,g.fotos.length?plural(g.fotos.length,"foto","fotos"):"sin fotos"].filter(Boolean).join(" · "))+'</small></span></label>';}).join("")+'</div>':"")+
   (sinGuardar?'<p class="cc-err-aviso">⚠ '+plural(sinGuardar,"foto sin guardar no irá","fotos sin guardar no irán")+' en el correo.</p>':"")+
   '<p class="cc-fotos-msg'+(error?" cc-err-aviso":"")+'" role="status">'+esc(mensaje)+'</p>'+
   (listo?(listo.compartir?'<button type="button" class="cc-foto-hacer" data-enviar>✉ Abrir en el correo</button>':"")+'<button type="button" data-bajar>Descargar PDF</button>'
    :grupos?.length?'<button type="button" class="cc-foto-hacer" data-preparar'+(ocupado||!sel.length?" disabled":"")+'>'+(ocupado?"Preparando…":"Preparar PDF · "+plural(sel.length,"carga","cargas")+", "+plural(n,"foto","fotos"))+'</button>':"")+
   '<button type="button" class="p3-cancel" data-cerrar>Cerrar</button>';
  const lista=dlg.querySelector(".cc-correo-lista");if(lista)lista.scrollTop=scroll;
  dlg.querySelectorAll("[data-carga]").forEach(i=>i.onchange=()=>{i.checked?elegidas.add(i.dataset.carga):elegidas.delete(i.dataset.carga);listo=null;mensaje="";error=false;pintar();});
  dlg.querySelector("[data-dia]")?.addEventListener("change",e=>{elegirDia(e.target.value);pintar();dlg.querySelector(".cc-correo-lista")?.scrollTo(0,0);});
  dlg.querySelector("[data-preparar]")?.addEventListener("click",()=>void preparar());
  dlg.querySelector("[data-enviar]")?.addEventListener("click",()=>void enviar());
  dlg.querySelector("[data-bajar]")?.addEventListener("click",bajar);
  dlg.querySelector("[data-cerrar]").onclick=()=>dlg.close();
 }
 async function preparar(){
  if(ocupado)return;
  ocupado=true;error=false;mensaje="Reuniendo las cargas y sus fotos…";pintar();
  try{
   const cargas=[];let bytes=0,pequenas=false;
   await actualizar?.(elegidos().map(g=>g.codigo));
   // De ocho en ocho: con todas las cargas del día, de una en una tardaría demasiado.
   const datos=new Map(),codigos=elegidos().map(g=>g.codigo);
   for(let i=0;i<codigos.length;i+=8)await Promise.all(codigos.slice(i,i+8).map(async c=>datos.set(c,await datosDe(c,true)||{})));
   for(const g of elegidos()){
    const con=[];
    for(const f of g.fotos){
     let b=new Uint8Array(await (await fotos.archivo(f)).arrayBuffer());
     if(pequenas)b=await encoger(b);
     con.push({...f,bytes:b});bytes+=b.length;
     if(bytes>MAX_BYTES&&!pequenas){
      pequenas=true;bytes=0;
      for(const x of [...cargas.flatMap(c=>c.fotos),...con]){x.bytes=await encoger(x.bytes);bytes+=x.bytes.length;}
     }
     if(bytes>MAX_BYTES)throw Error("Son demasiadas fotos para un solo correo. Quita alguna carga.");
    }
    cargas.push({codigo:g.codigo,...datos.get(g.codigo),fotos:con});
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
   const [lista,d]=await Promise.all([fotos.listar(),diasDe()]);
   conFotos=agruparPorCarga(lista);dias=d.dias;elegirDia(d.elegido);
  }catch(e){error=true;mensaje="No se han podido buscar las cargas y sus fotos. ¿Hay conexión?";}
  if(dlg.isConnected)pintar();
 })();
}
