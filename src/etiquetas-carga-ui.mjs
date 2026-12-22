// Pantalla «Etiquetas de carga»: se eligen una o varias hojas de carga en PDF
// y se descarga un PDF con las etiquetas (2 por folio, sin repetir clientes).
// Las etiquetas no se guardan; las hojas leídas se pasan a los informes de yogures y leche (alLeer/alTerminar).
import {extraerCabeceras,quitarDuplicados,generarPdfEtiquetas,nombreArchivoEtiquetas,htmlEtiquetas,extraerLineasKg,resumenKilos,htmlListadoKilos,generarPdfListadoKilos} from "./etiquetas-carga.mjs";

let pdfjsPromise;
function pdfEngine(){
  if(!pdfjsPromise)pdfjsPromise=import("../vendor/pdf.min.mjs").then(module=>{
    module.GlobalWorkerOptions.workerSrc=new URL("../vendor/pdf.worker.min.mjs",import.meta.url).href;
    return module;
  }).catch(error=>{pdfjsPromise=null;throw error;});
  return pdfjsPromise;
}

export async function leerPaginasPdf(file){
  const engine=await pdfEngine();
  const task=engine.getDocument({data:new Uint8Array(await file.arrayBuffer())});
  const pdf=await task.promise,pages=[];
  try{
    for(let number=1;number<=pdf.numPages;number++){
      const page=await pdf.getPage(number);
      const viewport=page.getViewport({scale:1});
      const content=await page.getTextContent();
      pages.push({number,items:content.items.filter(i=>typeof i.str==="string").map(i=>({
        text:i.str,x:i.transform?.[4]??0,y:viewport.height-(i.transform?.[5]??0)
      }))});
    }
    return pages;
  }finally{await task.destroy();}
}

// iPhone/iPad con la app instalada puede ignorar window.print(): allí se comparte el PDF
// y en el menú de compartir se elige «Imprimir».
export const esIosInstalada=()=>/iPhone|iPad|iPod/i.test(navigator.userAgent||"")&&
  (navigator.standalone===true||window.matchMedia?.("(display-mode: standalone)")?.matches===true);

export async function imprimirEnMarco(html,{ajustar=true}={}){
  document.getElementById("etiquetasPrintFrame")?.remove();
  const frame=document.createElement("iframe");
  frame.id="etiquetasPrintFrame";frame.title="Etiquetas para imprimir";frame.setAttribute("aria-hidden","true");
  frame.style.cssText="position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0";
  const cargado=new Promise(resolve=>{frame.onload=resolve;});
  frame.srcdoc=html;document.body.appendChild(frame);await cargado;
  const doc=frame.contentDocument,win=frame.contentWindow;
  if(doc.fonts?.ready)await doc.fonts.ready;
  // Reduce la letra de lo que no quepa en su sitio.
  if(ajustar)doc.querySelectorAll(".et-ruta,.et-cliente,.et-carga").forEach(el=>{
    let px=parseFloat(win.getComputedStyle(el).fontSize);
    while((el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1||el.getBoundingClientRect().width>el.parentElement.clientWidth)&&px>14){px-=2;el.style.fontSize=px+"px";}
  });
  win.focus();win.print();
}

export function mountEtiquetasCarga({$,alLeer=null,alTerminar=null}){
  const input=$("etiquetasArchivos"),estado=$("etiquetasEstado"),lista=$("etiquetasLista");
  const generar=$("etiquetasGenerar"),imprimir=$("etiquetasImprimir"),limpiarBtn=$("etiquetasLimpiar");
  const kilosBtn=$("etiquetasKilos"),kilosPdfBtn=$("etiquetasKilosPdf");
  let cabeceras=[],lineasKg=[],busy=false;
  const setEstado=(texto,nivel="")=>{estado.textContent=texto;estado.className="status "+nivel;};

  function pintar(){
    const {etiquetas,duplicadas}=quitarDuplicados(cabeceras);
    lista.replaceChildren();
    for(const e of etiquetas){
      const fila=document.createElement("li");
      const ruta=document.createElement("b");ruta.textContent=e.ruta;
      const cliente=document.createElement("span");cliente.textContent=e.cliente;
      const carga=document.createElement("small");carga.textContent=e.carga;
      fila.append(ruta,cliente,carga);lista.appendChild(fila);
    }
    generar.disabled=busy||!etiquetas.length;
    imprimir.disabled=busy||!etiquetas.length;
    limpiarBtn.disabled=busy||!cabeceras.length;
    kilosBtn.disabled=busy||!cabeceras.length;kilosPdfBtn.disabled=busy||!cabeceras.length;
    return {etiquetas,duplicadas};
  }

  function reiniciar(){cabeceras=[];lineasKg=[];input.value="";pintar();setEstado("Elige una o varias hojas de carga en PDF.");}

  input.addEventListener("change",async()=>{
    const files=[...(input.files||[])];
    if(!files.length||busy)return;
    busy=true;pintar();
    const fallidos=[],sinCabecera=[];
    try{
      for(const [i,file] of files.entries()){
        setEstado("Leyendo "+(i+1)+" de "+files.length+": "+file.name+"…");
        try{
          const paginas=await leerPaginasPdf(file);
          const nuevas=extraerCabeceras(paginas,file.name);
          lineasKg.push(...extraerLineasKg(paginas,file.name));
          if(!nuevas.length)sinCabecera.push(file.name);
          cabeceras.push(...nuevas);
          await alLeer?.(paginas,file.name);
        }catch{fallidos.push(file.name);}
      }
    }finally{busy=false;input.value="";}
    const {etiquetas,duplicadas}=pintar();
    const partes=[etiquetas.length+" etiqueta"+(etiquetas.length===1?"":"s")+" ("+Math.ceil(etiquetas.length/2)+" folio"+(Math.ceil(etiquetas.length/2)===1?"":"s")+")"];
    if(duplicadas)partes.push(duplicadas+" repetida"+(duplicadas===1?"":"s")+" no se imprime"+(duplicadas===1?"":"n"));
    const kg=resumenKilos(lineasKg);partes.push(kg.cargas.reduce((n,c)=>n+c.referencias.length,0)+" referencia(s) en kilos");
    if(sinCabecera.length)partes.push("sin clientes en: "+sinCabecera.join(", "));
    if(fallidos.length)partes.push("no se pudo leer: "+fallidos.join(", "));
    setEstado(partes.join(" · "),fallidos.length||sinCabecera.length?"error":"ok");
    void alTerminar?.();
  });

  generar.addEventListener("click",async()=>{
    const {etiquetas}=quitarDuplicados(cabeceras);
    if(!etiquetas.length||busy)return;
    busy=true;pintar();setEstado("Generando PDF de etiquetas…");
    try{
      const bytes=await generarPdfEtiquetas(etiquetas);
      const blob=new Blob([bytes],{type:"application/pdf"});
      const url=URL.createObjectURL(blob),link=document.createElement("a");
      link.href=url;link.download=nombreArchivoEtiquetas(etiquetas);
      document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      setEstado("PDF descargado: "+link.download+". Ábrelo e imprímelo en A4.","ok");
    }catch(error){setEstado("No se pudo generar el PDF: "+(error?.message||error),"error");}
    finally{busy=false;pintar();}
  });

  imprimir.addEventListener("click",async()=>{
    const {etiquetas}=quitarDuplicados(cabeceras);
    if(!etiquetas.length||busy)return;
    busy=true;pintar();
    try{
      if(esIosInstalada()){
        setEstado("Preparando etiquetas…");
        const file=new File([await generarPdfEtiquetas(etiquetas)],nombreArchivoEtiquetas(etiquetas),{type:"application/pdf"});
        if(!navigator.share||typeof navigator.canShare==="function"&&!navigator.canShare({files:[file]})){
          setEstado("Este iPhone no deja imprimir desde la app. Usa «Descargar PDF de etiquetas» e imprímelo desde Archivos.","error");return;
        }
        setEstado("En el menú que aparece, elige «Imprimir».","ok");
        await navigator.share({files:[file],title:"Etiquetas de carga"});
      }else{
        await imprimirEnMarco(htmlEtiquetas(etiquetas));
        setEstado("Etiquetas enviadas a imprimir ("+Math.ceil(etiquetas.length/2)+" folios, A4 vertical).","ok");
      }
    }catch(error){
      if(error?.name!=="AbortError")setEstado("No se pudo imprimir: "+(error?.message||error)+". Prueba con «Descargar PDF de etiquetas».","error");
    }finally{busy=false;pintar();}
  });

  // Listado de referencias en kilos (Cód. ud.1 = KG) por carga.
  async function pdfKilos(){const r=resumenKilos(lineasKg);return {r,bytes:await generarPdfListadoKilos(r)};}
  const nombreKilos=r=>"Kilos_"+(r.cargas.length===1?r.cargas[0].carga:r.cargas.length+"_cargas")+".pdf";
  kilosPdfBtn.addEventListener("click",async()=>{
    if(busy||!cabeceras.length)return;busy=true;pintar();
    try{
      const {r,bytes}=await pdfKilos();
      const url=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"})),link=document.createElement("a");
      link.href=url;link.download=nombreKilos(r);document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      setEstado("PDF descargado: "+link.download+(r.avisos.length?" · Revisa: "+r.avisos.join("; "):""),r.avisos.length?"error":"ok");
    }catch(error){setEstado("No se pudo generar el listado de kilos: "+(error?.message||error),"error");}
    finally{busy=false;pintar();}
  });
  kilosBtn.addEventListener("click",async()=>{
    if(busy||!cabeceras.length)return;busy=true;pintar();
    try{
      const r=resumenKilos(lineasKg);
      if(esIosInstalada()){
        const file=new File([await generarPdfListadoKilos(r)],nombreKilos(r),{type:"application/pdf"});
        if(!navigator.share||typeof navigator.canShare==="function"&&!navigator.canShare({files:[file]})){setEstado("Este iPhone no deja imprimir desde la app. Usa «Descargar PDF de kilos».","error");return;}
        setEstado("En el menú que aparece, elige «Imprimir».","ok");
        await navigator.share({files:[file],title:"Listado de kilos"});
      }else{
        await imprimirEnMarco(htmlListadoKilos(r),{ajustar:false});
        setEstado("Listado de kilos enviado a imprimir"+(r.avisos.length?" · Revisa: "+r.avisos.join("; "):"")+".",r.avisos.length?"error":"ok");
      }
    }catch(error){if(error?.name!=="AbortError")setEstado("No se pudo imprimir el listado de kilos: "+(error?.message||error),"error");}
    finally{busy=false;pintar();}
  });

  limpiarBtn.addEventListener("click",reiniciar);
  return {reiniciar};
}
