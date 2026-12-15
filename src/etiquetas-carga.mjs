// VISURA PREPARA · Etiquetas de carga.
// Lee las cabeceras de la «Hoja de carga agrupado por cliente» (PDF de Business Central)
// y genera un PDF A4 con dos etiquetas por folio: ruta, cliente y número de carga.
// Todo ocurre en el propio aparato: no se guarda nada en el servidor.

const RE_REPARTIDOR=/^\s*Repartidor:\s*(\S+)/i;
// «Cab carga: Preventa, LP26-23466» (agrupado por cliente) o «Carga: Preventa, LP26-23480» (hoja vertical).
const RE_CARGA=/(?:Cab\s*)?carga:[^,]*,\s*([A-Z]{1,4}\d{2}-\d{3,})/i;
const RE_OBSERVACIONES=/^\s*Observaciones:\s*(.*)$/i;
const RE_CODIGO_CLIENTE=/^\s*(CLI\d+)\s*$/i;

const limpiar=texto=>String(texto??"").replace(/\s+/g," ").trim();

// "FC126" → "FC 126". Si el código no sigue el patrón letras+números, se deja igual.
export function formatearRuta(codigo){
  const valor=limpiar(codigo).toUpperCase();
  const partes=valor.match(/^([A-Z]+)\s*(\d+)$/);
  return partes?partes[1]+" "+partes[2]:valor;
}

// Texto de «Observaciones:» más lo que haya a su derecha en la misma línea.
function textoObservaciones(items,obs){
  const resto=items.filter(item=>item!==obs&&Math.abs(item.y-obs.y)<=2&&item.x>obs.x).sort((a,b)=>a.x-b.x);
  return limpiar([obs.text.match(RE_OBSERVACIONES)[1],...resto.map(item=>item.text)].join(" "));
}

// pages: [{items:[{text,x,y}]}] con y creciendo hacia abajo (como en src/pdf.mjs).
// Devuelve una cabecera por cada página que empieza un cliente (las que tienen «Repartidor:»).
// Dos formatos de Business Central:
//  · «Hoja de carga agrupado por cliente»: el texto central es el cliente (debajo de «Repartidor:»).
//  · «Hoja de carga» vertical: una etiqueta por carga y el texto central es el campo «Observaciones:».
export function extraerCabeceras(pages,origen=""){
  const cabeceras=[];
  for(const [indice,page] of (pages||[]).entries()){
    const items=(page?.items||[]).filter(item=>limpiar(item?.text));
    const repartidor=items.find(item=>RE_REPARTIDOR.test(item.text));
    if(!repartidor)continue;
    const ruta=formatearRuta(repartidor.text.match(RE_REPARTIDOR)[1]);
    const cargaItem=items.filter(item=>RE_CARGA.test(item.text)).sort((a,b)=>a.y-b.y)[0];
    const carga=cargaItem?cargaItem.text.match(RE_CARGA)[1].toUpperCase():"";
    const obs=items.find(item=>RE_OBSERVACIONES.test(item.text));
    if(obs){
      if(!carga)continue;
      cabeceras.push({ruta,cliente:textoObservaciones(items,obs),carga,codigoCliente:"",tipo:"vertical",origen,pagina:page.number??indice+1});
      continue;
    }
    // El bloque del cliente va en la misma columna, justo debajo de «Repartidor:».
    const columna=items
      .filter(item=>item!==repartidor&&Math.abs(item.x-repartidor.x)<=6&&item.y>repartidor.y+1&&item.y<=repartidor.y+60)
      .sort((a,b)=>a.y-b.y);
    const cliente=limpiar(columna[0]?.text);
    const codigoCliente=limpiar(columna.find(item=>RE_CODIGO_CLIENTE.test(item.text))?.text).toUpperCase();
    if(!cliente||!carga)continue;
    cabeceras.push({ruta,cliente,carga,codigoCliente,tipo:"cliente",origen,pagina:page.number??indice+1});
  }
  return cabeceras;
}

// Sin repetir: misma carga + mismo cliente (por código si lo hay, si no por nombre) + misma ruta.
export function claveEtiqueta(e){
  return [e.carga,e.codigoCliente||String(e.cliente||"").toUpperCase(),e.ruta].join("|");
}
export function quitarDuplicados(cabeceras){
  const vistas=new Set(),unicas=[];
  let duplicadas=0;
  for(const e of cabeceras||[]){
    const clave=claveEtiqueta(e);
    if(vistas.has(clave)){duplicadas++;continue;}
    vistas.add(clave);unicas.push(e);
  }
  return {etiquetas:unicas,duplicadas};
}

// Parte un texto en líneas que quepan en el ancho dado.
export function partirEnLineas(texto,ancho,medir){
  const palabras=limpiar(texto).split(" ").filter(Boolean),lineas=[];
  let actual="";
  for(const palabra of palabras){
    const prueba=actual?actual+" "+palabra:palabra;
    if(!actual||medir(prueba)<=ancho)actual=prueba;
    else{lineas.push(actual);actual=palabra;}
  }
  if(actual)lineas.push(actual);
  return lineas;
}

// Helvetica estándar (WinAnsi) no tiene todos los caracteres: se sustituyen los que no puede escribir.
function textoImprimible(texto,font){
  return [...limpiar(texto).toUpperCase()].map(c=>{
    try{font.encodeText(c);return c;}
    catch{const base=c.normalize("NFD").replace(/[̀-ͯ]/g,"");try{font.encodeText(base);return base;}catch{return "?";}}
  }).join("");
}

const A4={ancho:595.28,alto:841.89};
const ROJO=[0.84,0.09,0.13];

export async function generarPdfEtiquetas(etiquetas,{pdfLib=null}={}){
  if(!etiquetas?.length)throw Error("No hay etiquetas que imprimir.");
  const {PDFDocument,StandardFonts,rgb}=pdfLib||await import("../vendor/pdf-lib.min.mjs");
  const doc=await PDFDocument.create();
  doc.setTitle("Etiquetas de carga");doc.setCreator("VISURA PREPARA");
  const font=await doc.embedFont(StandardFonts.HelveticaBold);
  const color=rgb(...ROJO),margen=40,anchoUtil=A4.ancho-margen*2,mitad=A4.alto/2;

  const tamañoQueCabe=(texto,maximo,minimo,maxLineas)=>{
    for(let size=maximo;size>=minimo;size-=2){
      const lineas=partirEnLineas(texto,anchoUtil,t=>font.widthOfTextAtSize(t,size));
      if(lineas.length<=maxLineas&&lineas.every(l=>font.widthOfTextAtSize(l,size)<=anchoUtil))return {size,lineas};
    }
    return {size:minimo,lineas:partirEnLineas(texto,anchoUtil,t=>font.widthOfTextAtSize(t,minimo))};
  };

  const dibujarEtiqueta=(page,e,yArriba)=>{
    const ruta=tamañoQueCabe(textoImprimible(e.ruta,font),96,40,1);
    const cliente=tamañoQueCabe(textoImprimible(e.cliente,font),56,24,3);
    const carga=tamañoQueCabe(textoImprimible(e.carga,font),80,36,1);
    // Sin observaciones, la etiqueta lleva solo ruta y carga.
    const bloques=[ruta,cliente,carga].filter(b=>b.lineas.length),separacion=22;
    const altoLinea=s=>s*1.12;
    const altoTotal=bloques.reduce((t,b)=>t+b.lineas.length*altoLinea(b.size),0)+separacion*(bloques.length-1);
    let y=yArriba-(mitad-altoTotal)/2;
    for(const [i,b] of bloques.entries()){
      for(const linea of b.lineas){
        y-=altoLinea(b.size);
        const w=font.widthOfTextAtSize(linea,b.size);
        page.drawText(linea,{x:(A4.ancho-w)/2,y:y+b.size*0.15,size:b.size,font,color});
      }
      if(i<bloques.length-1)y-=separacion;
    }
  };

  for(let i=0;i<etiquetas.length;i+=2){
    const page=doc.addPage([A4.ancho,A4.alto]);
    dibujarEtiqueta(page,etiquetas[i],A4.alto);
    // Línea de corte discontinua en mitad del folio.
    page.drawLine({start:{x:20,y:mitad},end:{x:A4.ancho-20,y:mitad},thickness:0.6,color:rgb(0.7,0.7,0.7),dashArray:[4,4]});
    if(etiquetas[i+1])dibujarEtiqueta(page,etiquetas[i+1],mitad);
  }
  return doc.save();
}

export function nombreArchivoEtiquetas(etiquetas){
  const cargas=[...new Set((etiquetas||[]).map(e=>e.carga))];
  if(cargas.length===1)return "Etiquetas_carga_"+cargas[0]+".pdf";
  return "Etiquetas_carga_"+cargas.length+"_cargas.pdf";
}

const escaparHtml=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

// Documento HTML para imprimir directamente (mismo diseño que el PDF: A4 vertical, 2 etiquetas por folio).
export function htmlEtiquetas(etiquetas){
  const etiqueta=e=>`<section class="et"><div class="et-ruta">${escaparHtml(e.ruta)}</div>${limpiar(e.cliente)?`<div class="et-cliente">${escaparHtml(limpiar(e.cliente).toUpperCase())}</div>`:""}<div class="et-carga">${escaparHtml(e.carga)}</div></section>`;
  const folios=[];
  for(let i=0;i<(etiquetas||[]).length;i+=2)folios.push(`<article class="folio">${etiqueta(etiquetas[i])}<hr>${etiquetas[i+1]?etiqueta(etiquetas[i+1]):'<section class="et"></section>'}</article>`);
  return `<!doctype html><html lang="es"><meta charset="utf-8"><title>Etiquetas de carga</title><style>
@page{size:A4 portrait;margin:0}
*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff}
body{font-family:Helvetica,Arial,sans-serif;font-weight:700;color:#d6172a;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.folio{width:210mm;height:296mm;display:flex;flex-direction:column;break-after:page;page-break-after:always;overflow:hidden}
.folio:last-child{break-after:auto;page-break-after:auto}
.folio hr{width:calc(100% - 14mm);margin:0 auto;border:0;border-top:.3mm dashed #b3b3b3}
.et{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8mm;padding:0 14mm;text-align:center;line-height:1.08;overflow:hidden}
.et-ruta{font-size:34mm;white-space:nowrap}
.et-cliente{font-size:19mm;max-height:3.3em;overflow-wrap:anywhere}
.et-carga{font-size:28mm;white-space:nowrap}
</style><body>${folios.join("")}</body></html>`;
}
