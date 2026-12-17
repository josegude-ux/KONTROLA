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

// ── Listado de referencias en KILOS (pedido por Jose el 17/12/2026) ──
// Lee las líneas de mercancía cuya unidad («Cód. ud.1») es kilogramo y las agrupa
// por carga y referencia, con el reparto por cliente. Las devoluciones (cantidad negativa) no entran.
const RE_PRD=/\bPRD\d{5,}\b/i;
const RE_KG=/^(?:KGS?|KILOS?|KILOGRAMOS?)$/;
const numeroPdf=t=>{
  const s=String(t??"").trim().replace(/\s/g,"");
  if(!/^-?\d{1,3}(?:\.\d{3})*(?:,\d+)?$|^-?\d+(?:[.,]\d+)?$/.test(s))return null;
  // «1.234,5» → 1234.5 · «2,500» → 2.5 · «110.000» (tres decimales de BC) → 110
  if(s.includes(","))return Number(s.replace(/\./g,"").replace(",","."));
  return Number(s);
};
export const esUnidadKg=texto=>RE_KG.test(String(texto??"").toUpperCase().replace(/[^A-Z]/g,""));

function columnas(items){
  const buscar=re=>items.find(i=>re.test(limpiar(i.text)));
  const desc=buscar(/^Descripci[oó]n$/i),lote=buscar(/^N[ºo°]\s*lote$|^lote$/i),total=buscar(/^Total$/i)||buscar(/^udades\.?$/i);
  const prevista=buscar(/^Prevista$/i)||buscar(/^Devoluciones$/i),unidad=buscar(/C[oó]d\.?\s*ud\.?\s*1|^ud\.?\s*1$/i);
  if(!desc||!total)return null;
  return {cabeceraY:Math.max(desc.y,total.y),descX:desc.x,loteX:lote?.x??(total.x-180),totalX:total.x,previstaX:prevista?.x??(total.x+30),unidadX:unidad?.x??(total.x+120)};
}

export function extraerLineasKg(pages,origen=""){
  const lineas=[];let cabecera=null,cols=null;
  for(const page of pages||[]){
    const items=(page?.items||[]).filter(i=>limpiar(i?.text));
    // Página con «Repartidor:» = empieza un cliente (o una carga en la hoja vertical).
    const nueva=extraerCabeceras([page],origen)[0];
    if(nueva)cabecera=nueva;
    cols=columnas(items)||cols;
    if(!cabecera||!cols)continue;
    const inicio=columnas(items)?.cabeceraY??0;
    const fin=items.filter(i=>/^TOTAL:$/i.test(limpiar(i.text))).map(i=>i.y).sort((a,b)=>a-b)[0]??Infinity;
    const zona=items.filter(i=>i.y>inicio+2&&i.y<fin);
    const filas=zona.filter(i=>RE_PRD.test(i.text)&&i.x<cols.descX+20).sort((a,b)=>a.y-b.y);
    filas.forEach((fila,n)=>{
      const arriba=n?(filas[n-1].y+fila.y)/2:fila.y-14;
      const abajo=n+1<filas.length?(fila.y+filas[n+1].y)/2:Math.min(fin,fila.y+30);
      const celdas=zona.filter(i=>i.y>=arriba&&i.y<abajo);
      const unidadTxt=celdas.filter(i=>i.x>=cols.previstaX+(cols.unidadX-cols.previstaX)/2&&/^[A-ZÁÉÍÓÚÑ.]+$/i.test(limpiar(i.text))).sort((a,b)=>Math.abs(a.y-fila.y)-Math.abs(b.y-fila.y))[0];
      if(!unidadTxt||!esUnidadKg(unidadTxt.text))return;
      const numeros=celdas.filter(i=>i.x>cols.loteX&&i.x<cols.previstaX-4&&numeroPdf(i.text)!==null).sort((a,b)=>Math.abs(a.x-cols.totalX)-Math.abs(b.x-cols.totalX));
      const kilos=numeros.length?numeroPdf(numeros[0].text):null;
      const descripcion=limpiar(celdas.filter(i=>i.x>=cols.descX-4&&i.x<cols.loteX-4).sort((a,b)=>a.y-b.y||a.x-b.x).map(i=>i.text).join(" "));
      lineas.push({carga:cabecera.carga,ruta:cabecera.ruta,cliente:cabecera.cliente,codigoCliente:cabecera.codigoCliente,referencia:fila.text.match(RE_PRD)[0].toUpperCase(),descripcion,kilos,origen,pagina:page.number});
    });
  }
  return lineas;
}

// Agrupa por carga y da una línea por cliente y referencia (Jose, 17/12: «una línea por cliente»).
// Quita líneas repetidas (mismo PDF importado dos veces) y aparta devoluciones y cantidades ilegibles.
export function resumenKilos(lineas){
  const vistas=new Set(),cargas=new Map(),avisos=[];let devoluciones=0;
  for(const l of lineas||[]){
    const clave=[l.carga,l.codigoCliente||l.cliente,l.referencia,l.kilos].join("|");
    if(vistas.has(clave))continue;vistas.add(clave);
    if(l.kilos===null||!Number.isFinite(l.kilos)){avisos.push("Cantidad ilegible en "+l.referencia+" ("+l.cliente+")");continue;}
    if(l.kilos<=0){devoluciones++;continue;}
    if(!cargas.has(l.carga))cargas.set(l.carga,{carga:l.carga,ruta:l.ruta,referencias:new Map()});
    const refs=cargas.get(l.carga).referencias,k=(l.codigoCliente||l.cliente)+"|"+l.referencia;
    if(!refs.has(k))refs.set(k,{cliente:l.cliente,referencia:l.referencia,descripcion:l.descripcion,kilos:0,orden:refs.size});
    refs.get(k).kilos+=l.kilos;
  }
  const lista=[...cargas.values()].map(c=>{
    const referencias=[...c.referencias.values()].map(r=>({...r,kilos:Math.round(r.kilos*1000)/1000})).sort((a,b)=>a.orden-b.orden);
    return {carga:c.carga,ruta:c.ruta,referencias,totalKilos:Math.round(referencias.reduce((t,r)=>t+r.kilos,0)*1000)/1000};
  });
  return {cargas:lista,devoluciones,avisos};
}

const fmtKg=n=>Number(n).toLocaleString("es-ES",{minimumFractionDigits:0,maximumFractionDigits:3});

// Hoja A4 para imprimir: por cada carga, una línea por cliente y referencia con sus kilos.
export function htmlListadoKilos(resumen,{fecha=new Date()}={}){
  const e=escaparHtml;
  const bloques=resumen.cargas.map(c=>`<section class="carga"><h2>${e(c.ruta)} · Carga ${e(c.carga)} <span>${fmtKg(c.totalKilos)} kg</span></h2><table><thead><tr><th>Cliente</th><th>Referencia</th><th>Descripción</th><th class="n">Kilos</th><th class="ok">✓</th></tr></thead><tbody>${c.referencias.map(r=>`<tr><td class="cl">${e(r.cliente)}</td><td>${e(r.referencia)}</td><td>${e(r.descripcion)}</td><td class="n">${fmtKg(r.kilos)}</td><td class="ok"></td></tr>`).join("")}</tbody><tfoot><tr><td colspan="3">Total ${c.referencias.length} línea${c.referencias.length===1?"":"s"}</td><td class="n">${fmtKg(c.totalKilos)}</td><td></td></tr></tfoot></table></section>`).join("");
  const vacio=resumen.cargas.length?"":`<p class="vacio">No hay ninguna línea en kilogramos en las hojas elegidas.</p>`;
  return `<!doctype html><html lang="es"><meta charset="utf-8"><title>Listado de kilos</title><style>
@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font:12px Arial,Helvetica,sans-serif;color:#111;margin:0}
h1{font-size:20px;margin:0 0 2px}.sub{color:#555;margin:0 0 10px}
.carga{break-inside:avoid;margin:0 0 14px}h2{font-size:16px;margin:0 0 4px;display:flex;justify-content:space-between;border-bottom:2px solid #d6172a;color:#d6172a}
table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:4px 5px;vertical-align:top;text-align:left}th{background:#eee}
.n{text-align:right;white-space:nowrap;font-weight:700;font-size:14px}.cl{font-size:11px}.ok{width:9mm}tfoot td{font-weight:700;background:#f6f6f6}.vacio{font-size:16px}
</style><body><h1>Listado de referencias en KILOS</h1><p class="sub">Hojas de carga importadas · ${e(fecha.toLocaleDateString("es-ES"))}${resumen.devoluciones?" · "+resumen.devoluciones+" devolución(es) en kg no incluidas":""}</p>${vacio}${bloques}</body></html>`;
}

// Mismo listado en PDF (para descargar y para imprimir desde iPhone).
export async function generarPdfListadoKilos(resumen,{pdfLib=null,fecha=new Date()}={}){
  const {PDFDocument,StandardFonts,rgb}=pdfLib||await import("../vendor/pdf-lib.min.mjs");
  const doc=await PDFDocument.create();doc.setTitle("Listado de kilos");doc.setCreator("VISURA PREPARA");
  const normal=await doc.embedFont(StandardFonts.Helvetica),negrita=await doc.embedFont(StandardFonts.HelveticaBold);
  const M=34,W=A4.ancho,H=A4.alto,rojo=rgb(...ROJO),gris=rgb(.55,.55,.55);
  const xCli=M,xRef=M+150,xDesc=M+222,xKg=W-M-40,xOk=W-M-26;
  let page,y;
  const nueva=()=>{page=doc.addPage([W,H]);y=H-M;};
  const recortar=(t,font,size,ancho)=>{t=textoImprimible(t,font);while(t&&font.widthOfTextAtSize(t,size)>ancho)t=t.slice(0,-1);return t;};
  const sitio=h=>{if(y-h<M)nueva();};
  nueva();
  page.drawText("LISTADO DE REFERENCIAS EN KILOS",{x:M,y:y-16,size:16,font:negrita});y-=22;
  page.drawText(textoImprimible("Hojas de carga importadas · "+fecha.toLocaleDateString("es-ES")+(resumen.devoluciones?" · "+resumen.devoluciones+" devolución(es) en kg no incluidas":""),normal),{x:M,y:y-10,size:9,font:normal,color:gris});y-=22;
  if(!resumen.cargas.length){page.drawText("No hay ninguna línea en kilogramos en las hojas elegidas.",{x:M,y:y-14,size:13,font:normal});}
  for(const c of resumen.cargas){
    sitio(60);
    page.drawText(textoImprimible(c.ruta+" · CARGA "+c.carga,negrita),{x:M,y:y-14,size:14,font:negrita,color:rojo});
    const tot=fmtKg(c.totalKilos)+" KG";page.drawText(tot,{x:W-M-negrita.widthOfTextAtSize(tot,14),y:y-14,size:14,font:negrita,color:rojo});
    y-=19;page.drawLine({start:{x:M,y},end:{x:W-M,y},thickness:1.5,color:rojo});y-=4;
    for(const r of c.referencias){
      sitio(18);
      page.drawText(recortar(r.cliente,negrita,9,xRef-xCli-6),{x:xCli,y:y-12,size:9,font:negrita});
      page.drawText(r.referencia,{x:xRef,y:y-12,size:9,font:normal});
      page.drawText(recortar(r.descripcion,normal,9,xKg-xDesc-50),{x:xDesc,y:y-12,size:9,font:normal});
      const kg=fmtKg(r.kilos);page.drawText(kg,{x:xKg+10-negrita.widthOfTextAtSize(kg,12),y:y-12,size:12,font:negrita});
      page.drawRectangle({x:xOk,y:y-14,width:12,height:12,borderColor:gris,borderWidth:.8});
      y-=17;page.drawLine({start:{x:M,y:y+2},end:{x:W-M,y:y+2},thickness:.4,color:rgb(.8,.8,.8)});
    }
    y-=12;
  }
  return doc.save();
}
