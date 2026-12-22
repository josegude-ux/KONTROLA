// Panel «Informes de yogures y leche» de la pantalla Etiquetas de carga.
// Guarda en el servidor las hojas leídas (una por carga, vale la impresa más tarde) y muestra,
// imprime o descarga el resumen del día y la evolución, iguales en todos los dispositivos.
import {extraerHojas,soloPreparacion,conVisitas,clasificarHoja,elegirHojas,resumenDia,resumenEvolucion,rangoEvolucion,hojaDia,hojaEvolucion,cuerpoHtml,htmlInforme,pdfInforme,INFORME_LACTEOS_CSS} from "./informe-lacteos.mjs";
import {diaDeTrabajo} from "./control-cargas-preparacion.mjs";

// Los yogures y la leche se preparan solo en A Coruña.
const ALMACEN="COR_01_COR",POR_ENVIO=20;

export async function guardarHojas(client,hojas){
  const cuenta={nueva:0,actualizada:0,igual:0,antigua:0};
  for(let i=0;i<hojas.length;i+=POR_ENVIO){
    const lote=hojas.slice(i,i+POR_ENVIO).map(({codigo,fecha,ruta,pesoKg,impresa,clientes,lineas})=>({codigo,fecha,ruta,pesoKg,impresa,clientes,lineas}));
    const {data,error}=await client.rpc("visura_lacteos_guardar",{p_almacen:ALMACEN,p_hojas:lote});
    if(error){error.guardadas=i;error.cuenta=cuenta;throw error;}
    for(const f of data||[])cuenta[f.out_resultado]=(cuenta[f.out_resultado]||0)+1;
  }
  return cuenta;
}
const plural=(n,uno,varios)=>n+" "+(n===1?uno:varios);
export function textoGuardado(c){
  const p=[];
  if(c.nueva)p.push(plural(c.nueva,"carga nueva guardada","cargas nuevas guardadas"));
  if(c.actualizada)p.push(plural(c.actualizada,"actualizada con una hoja más reciente","actualizadas con una hoja más reciente"));
  if(c.igual)p.push(plural(c.igual,"ya estaba guardada","ya estaban guardadas"));
  if(c.antigua)p.push(plural(c.antigua,"no se cambia porque ya hay una hoja más reciente","no se cambian porque ya hay una hoja más reciente"));
  return p.join(" · ");
}

export function mountInformeLacteos({$,getClient,imprimirHtml,esIosInstalada}){
  const salida=$("lacteosSalida"),estado=$("lacteosEstado"),guardado=$("lacteosGuardado"),reintentar=$("lacteosReintentar");
  const fecha=$("lacteosFecha"),agrupar=$("lacteosAgrupar"),imprimir=$("lacteosImprimir"),pdf=$("lacteosPdf");
  const btnDia=$("lacteosDia"),btnEvo=$("lacteosEvolucion");
  let vista="dia",hoja=null,serie=0,leidas=[],vistas=[],pendientes=[],avisos=[],ajenas=new Set(),cuenta={},guardando=false,imprimiendo=false;
  const estilo=document.createElement("style");estilo.textContent=INFORME_LACTEOS_CSS;document.head.appendChild(estilo);
  const poner=(el,t,nivel="")=>{el.textContent=t;el.className="status "+nivel;};
  const botones=()=>{const no=imprimiendo||!hoja||!hoja.bloques.length;imprimir.disabled=no;pdf.disabled=no;reintentar.hidden=guardando||!pendientes.length;};

  async function cargar(){
    const mia=++serie,dia=fecha.value||diaDeTrabajo();
    btnDia.setAttribute("aria-pressed",String(vista==="dia"));btnEvo.setAttribute("aria-pressed",String(vista==="evolucion"));
    $("lacteosAgruparCampo").hidden=vista!=="evolucion";
    hoja=null;botones();salida.replaceChildren();poner(estado,"Cargando…");
    try{
      const client=getClient();if(!client)throw Error("sin sesión");
      let nueva;
      if(vista==="dia"){
        const {data,error}=await client.from("visura_lacteos_hojas").select("codigo,fecha,ruta,peso_kg,clientes,lineas").eq("almacen",ALMACEN).eq("fecha",dia).order("codigo").limit(500);
        if(error)throw error;nueva=hojaDia(resumenDia(data,dia));
      }else{
        const modo=agrupar.value,r=rangoEvolucion(modo,dia);
        const {data,error}=await client.rpc("visura_lacteos_evolucion",{p_almacen:ALMACEN,p_agrupar:modo,p_desde:r.desde,p_hasta:r.hasta});
        if(error)throw error;nueva=hojaEvolucion(resumenEvolucion(data,modo,dia));
      }
      if(mia!==serie)return;
      hoja=nueva;salida.innerHTML=cuerpoHtml(hoja);poner(estado,"");
    }catch(error){if(mia===serie)poner(estado,"No se pudo cargar el informe. Comprueba la conexión y vuelve a intentarlo. ("+(error?.message||error)+")","error");}
    finally{if(mia===serie)botones();}
  }

  // La pantalla de etiquetas llama a leer() con cada PDF y a guardar() al terminar el lote.
  // Se guarda cada 20 cargas para que, si se cierra la app a medias, lo leído hasta ahí ya esté.
  async function leer(paginas,nombre){
    try{
      const hojas=extraerHojas(paginas,nombre);
      for(const h of hojas){
        const tipo=clasificarHoja(h);
        if(tipo==="no")ajenas.add(h.codigo);
        else if(h.problemas.length)avisos.push(h.codigo+" ("+h.problemas[0]+")");
        else if(tipo==="duda")avisos.push(h.codigo+" ("+(h.ruta||"sin repartidor")+": no es una carga de lácteos conocida)");
        else leidas.push(conVisitas(soloPreparacion(h)));
      }
    }catch{avisos.push(nombre+" (no se pudo leer la mercancía)");}
    if(leidas.length>=POR_ENVIO)await enviar();
  }
  // Devuelve el error, si lo hay. Lo no guardado queda en pendientes para reintentarlo.
  async function enviar(){
    if(guardando)return null;
    const codigos=new Set([...pendientes,...leidas].map(h=>h.codigo));
    // Se compara con todo lo leído en esta sesión: una misma impresión puede venir repartida en varios PDF.
    vistas=elegirHojas([...vistas,...leidas]);leidas=[];
    pendientes=vistas.filter(h=>codigos.has(h.codigo));
    if(!pendientes.length)return null;
    guardando=true;botones();
    try{
      const client=getClient();if(!client)throw Error("sin sesión");
      const c=await guardarHojas(client,pendientes);
      for(const k in c)cuenta[k]=(cuenta[k]||0)+c[k];
      pendientes=[];poner(guardado,"Guardando para los informes… "+textoGuardado(cuenta));
      return null;
    }catch(error){return error;}
    finally{guardando=false;botones();}
  }
  async function guardar(){
    if(guardando)return;
    const error=await enviar(),malas=[...new Set(avisos)],hecho=textoGuardado(cuenta);avisos=[];
    const otras=ajenas.size?plural(ajenas.size,"carga normal no se guarda aquí","cargas normales no se guardan aquí"):"";ajenas=new Set();
    const guardadas=Object.values(cuenta).some(Boolean);cuenta={};
    const sinLeer=malas.length?"Sin guardar, revísalas: "+malas.slice(0,8).join("; ")+(malas.length>8?" y "+(malas.length-8)+" más":""):"";
    const fallo=error?"No se guardaron todas las cargas para los informes. Las etiquetas sí se pueden imprimir. Pulsa «Reintentar guardado» antes de salir. ("+(error?.message||error)+")":"";
    const texto=[fallo,hecho,otras,sinLeer].filter(Boolean).join(" · ");
    poner(guardado,fallo||hecho||sinLeer?texto:"No hay hojas de yogures y leche en estos PDF: no se ha guardado nada para los informes."+(otras?" ("+otras+")":""),fallo||sinLeer?"error":hecho?"ok":"");
    if(guardadas&&!fallo){fecha.value=vistas.map(h=>h.fecha).sort().at(-1);await cargar();}
  }

  async function sacar(tarea){
    if(imprimiendo||!hoja)return;imprimiendo=true;botones();
    try{await tarea(hoja);}
    catch(error){if(error?.name!=="AbortError")poner(estado,"No se pudo sacar el informe: "+(error?.message||error),"error");}
    finally{imprimiendo=false;botones();}
  }
  imprimir.addEventListener("click",()=>sacar(async h=>{
    if(!esIosInstalada()){await imprimirHtml(htmlInforme(h),{ajustar:false});return;}
    const file=new File([await pdfInforme(h)],h.archivo,{type:"application/pdf"});
    if(!navigator.share||typeof navigator.canShare==="function"&&!navigator.canShare({files:[file]})){poner(estado,"Este iPhone no deja imprimir desde la app. Usa «Descargar PDF».","error");return;}
    poner(estado,"En el menú que aparece, elige «Imprimir».","ok");
    await navigator.share({files:[file],title:h.titulo});
  }));
  pdf.addEventListener("click",()=>sacar(async h=>{
    const url=URL.createObjectURL(new Blob([await pdfInforme(h)],{type:"application/pdf"})),link=document.createElement("a");
    link.href=url;link.download=h.archivo;document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);poner(estado,"PDF descargado: "+h.archivo,"ok");
  }));
  btnDia.addEventListener("click",()=>{vista="dia";void cargar();});
  btnEvo.addEventListener("click",()=>{vista="evolucion";void cargar();});
  fecha.addEventListener("change",()=>void cargar());
  agrupar.addEventListener("change",()=>void cargar());
  reintentar.addEventListener("click",()=>void guardar());
  return {leer,guardar,abrir(){if(!fecha.value)fecha.value=diaDeTrabajo();if(!pendientes.length&&!guardando)poner(guardado,"");return cargar();}};
}
