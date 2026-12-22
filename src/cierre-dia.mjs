// Cierre del día · resumen del turno para el panel de cargas de VISURA PREPARA.
// Solo LEE datos: no cambia cargas, verificaciones, incidencias ni impresiones.
// Lo calculado aquí son funciones puras (fáciles de probar); la lectura del servidor va aparte.
import {leerCodigosLacteos} from "./informe-lacteos.mjs";
const CODE=/^LP[0-9]{2}-[0-9]{4,6}$/;

export const TIPOS_INCIDENCIA={falta:"Falta",cambiado:"Cambiado",sobrante:"Sobra",rotura:"Rotura"};
const PREPARACION={sin_iniciar:"Sin empezar",en_preparacion:"Preparando",finalizada:"Preparada"};

// El turno empieza a las 12:00 (igual que el «día de trabajo» del panel, que cambia a las 12:00).
export function inicioTurno(ahora=new Date()){
 const d=new Date(ahora.getTime()-12*3600000);
 d.setHours(12,0,0,0);
 return d;
}

function texto(v){return String(v??"").trim();}
function ultimoPorCodigo(filas,campoFecha){
 const m=new Map();
 for(const f of filas||[]){
  const c=texto(f.codigo);if(!CODE.test(c))continue;
  const prev=m.get(c);
  if(!prev||String(f[campoFecha]||"")>String(prev[campoFecha]||""))m.set(c,f);
 }
 return m;
}

// Estado de control de una carga, de más firme a menos.
export function estadoControl({cierre=null,servidor=null,lineas=0,panel=""}={}){
 if(cierre)return cierre.incidencias_aceptadas?"Controlada con diferencias":"Controlada";
 if(texto(panel)==="cerrada")return "Controlada";
 if(servidor?.estado==="finalizada"&&servidor?.cierre_tipo==="por_control")return "Controlada";
 if(lineas>0||texto(panel)==="verificacion_en_curso")return "Control a medias";
 return "Sin controlar";
}
export const esControlada=s=>s==="Controlada"||s==="Controlada con diferencias";

/**
 * cargas: [{codigo, repartidor, matricula, peso, preparacionLocal}] del día y la ruta elegidos.
 * servidor: {cargas:[visura_p3_cargas], cierres:[visura_p3_verif_cierres], lineas:[visura_p3_verif_lineas con estado incident o todas],
 *            lacteas:Set de códigos de cargas de lácteos (si falta, vale lo que diga el aparato en cargas[].lacteos),
 *            incidencias:[visura_inc_incidencias], impresas:Map(codigo→{veces,ultima_en})}
 * estadosPanel: {codigo: 'cerrada'|'verificacion_en_curso'|...}
 * cotejo: resultado de cotejarConVisura (Excel del ERP) o null.
 */
export function resumenCierre({dia="",ruta="",cargas=[],servidor={},estadosPanel={},cotejo=null,ahora=new Date(),sinServidor=""}={}){
 const srv=ultimoPorCodigo(servidor.cargas,"actualizado_en");
 const cierres=ultimoPorCodigo(servidor.cierres,"en");
 const lineas=new Map(),difs=new Map();
 for(const l of servidor.lineas||[]){
  const c=texto(l.codigo);
  lineas.set(c,(lineas.get(c)||0)+1);
  if(l.estado==="incident")difs.set(c,(difs.get(c)||0)+1);
 }
 const impresas=servidor.impresas instanceof Map?servidor.impresas:new Map();
 const vistos=new Set(),filas=[];
 for(const c of cargas){
  const codigo=texto(c.codigo);
  if(!CODE.test(codigo)||vistos.has(codigo))continue;
  vistos.add(codigo);
  const s=srv.get(codigo)||null,cierre=cierres.get(codigo)||null;
  const control=estadoControl({cierre,servidor:s,lineas:lineas.get(codigo)||0,panel:estadosPanel[codigo]});
  const preparacion=PREPARACION[s?.estado]||texto(c.preparacionLocal)||"Sin empezar";
  filas.push({
   codigo,repartidor:texto(c.repartidor),matricula:texto(c.matricula),peso:Number(c.peso)||0,
   preparador:texto(s?.operario_nombre),preparacion,control,
   controlador:texto(cierre?.actor_nombre),diferencias:difs.get(codigo)||0,
   impresa:impresas.has(codigo),
   lacteos:servidor.lacteas instanceof Set?servidor.lacteas.has(codigo):!!c.lacteos,
  });
 }
 const orden={"Sin controlar":0,"Control a medias":1,"Controlada con diferencias":2,"Controlada":3};
 filas.sort((a,b)=>(orden[a.control]??0)-(orden[b.control]??0)||b.peso-a.peso||a.codigo.localeCompare(b.codigo));
 // Los lácteos se cuentan aparte (Jose, 22/12). En «Lo que falta» salen todas, para que ninguna pase desapercibida.
 const contar=fs=>{
  const controladas=fs.filter(f=>esControlada(f.control)).length;
  const sinEmpezar=fs.filter(f=>f.preparacion==="Sin empezar"&&f.control==="Sin controlar").length;
  return {cargas:fs.length,controladas,aMedias:fs.length-controladas-sinEmpezar,sinEmpezar,
   sinImprimir:fs.filter(f=>!f.impresa).length,conDiferencias:fs.filter(f=>f.diferencias>0).length};
 };
 const normales=filas.filter(f=>!f.lacteos),lacteas=filas.filter(f=>f.lacteos);
 const incid=(servidor.incidencias||[]).map(i=>({
  codigo:texto(i.codigo),tipo:TIPOS_INCIDENCIA[i.tipo]||texto(i.tipo),
  producto:texto(i.producto_descripcion)||texto(i.producto_sku),sku:texto(i.producto_sku),
  cantidad:Number(i.cantidad)||0,unidad:texto(i.unidad),
  anotadoPor:texto(i.anotado_nombre),en:texto(i.anotado_en),
  revisada:i.estado==="revisada",
 })).sort((a,b)=>Number(a.revisada)-Number(b.revisada)||b.en.localeCompare(a.en));
 let faltanMeter=null;
 if(cotejo){
  faltanMeter=(cotejo.faltanMeter||[]).filter(c=>!ruta||rutaExcel(c)===ruta)
   .map(c=>({codigo:c.codigo,repartidor:texto(c.repartidor),aviso:texto(c.aviso)}));
 }
 return {
  dia,ruta,generado:ahora.toISOString(),desde:inicioTurno(ahora).toISOString(),sinServidor,
  totales:{...contar(normales),incidencias:incid.length,incidenciasPendientes:incid.filter(i=>!i.revisada).length},
  totalesLacteos:contar(lacteas),
  cargas:normales,
  cargasLacteos:lacteas,
  incidencias:incid,
  pendientes:{
   sinControlar:filas.filter(f=>!esControlada(f.control)),
   sinImprimir:filas.filter(f=>!f.impresa),
   faltanMeter,
   excel:cotejo?texto(cotejo.archivo):"",
  },
 };
}
function rutaExcel(c){
 const camion=texto(c.camion).toUpperCase();
 return /^FR[A-Z0-9]/.test(camion)||/FERROL/i.test(texto(c.observaciones))?"FERROL":"CORUÑA";
}

// ---------- Presentación ----------
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fechaES=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||"")?d.split("-").reverse().join("/"):"";
export function horaES(iso){const d=new Date(iso);return Number.isNaN(d.getTime())?"":d.toLocaleString("es-ES",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});}
const kg=n=>Math.round(Number(n)||0).toLocaleString("es-ES");
const claseControl={"Controlada":"ok","Controlada con diferencias":"dif","Control a medias":"medio","Sin controlar":"no"};

export function tituloCierre(r){
 return "Cierre del día · "+(fechaES(r.dia)||"sin fecha")+" · "+(r.ruta==="FERROL"?"Ferrol":"Coruña");
}

const resumenLacteosTxt=t=>"Lácteos, aparte: "+t.cargas+(t.cargas===1?" carga":" cargas")+" · Controladas: "+t.controladas+" · A medias: "+t.aMedias+" · Sin empezar: "+t.sinEmpezar+" · Sin imprimir: "+t.sinImprimir;
export function cierreHTML(r){
 const t=r.totales;
 const caja=(etq,n,cls="")=>'<div class="cd-caja '+cls+'"><small>'+esc(etq)+'</small><strong>'+n+'</strong></div>';
 const tl=r.totalesLacteos;
 const tablaCargas=cs=>'<table class="cd-tabla"><thead><tr><th>Carga</th><th>Preparó</th><th>Control</th><th>Impresa</th></tr></thead><tbody>'+cs.map(f=>'<tr><td><b>'+esc(f.codigo)+'</b><div class="cd-sub">'+esc(f.repartidor||"Sin repartidor")+(f.matricula?" · "+esc(f.matricula):"")+'</div></td>'+
  '<td>'+esc(f.preparador||"—")+'<div class="cd-sub">'+esc(f.preparacion)+'</div></td>'+
  '<td><span class="cd-chip '+claseControl[f.control]+'">'+esc(f.control)+'</span>'+(f.diferencias?'<div class="cd-sub">'+f.diferencias+' artículo'+(f.diferencias===1?"":"s")+' con diferencia</div>':"")+(f.controlador?'<div class="cd-sub">'+esc(f.controlador)+'</div>':"")+'</td>'+
  '<td>'+(f.impresa?'<span class="cd-si">Sí</span>':'<span class="cd-noimp">No</span>')+'</td></tr>').join("")+'</tbody></table>';
 const filasInc=r.incidencias.map(i=>'<tr><td><b>'+esc(i.codigo)+'</b></td><td>'+esc(i.tipo)+'</td><td>'+esc(i.producto)+'<div class="cd-sub">'+esc(i.sku)+'</div></td><td>'+esc(String(i.cantidad).replace(".",","))+" "+esc(i.unidad)+'</td><td>'+(i.revisada?'<span class="cd-si">Revisada</span>':'<span class="cd-noimp">Pendiente</span>')+'<div class="cd-sub">'+esc(i.anotadoPor)+" · "+esc(horaES(i.en))+'</div></td></tr>').join("");
 const lista=(filas,vacio,detalle=f=>f.aviso?' <span class="cd-aviso">('+esc(f.aviso)+')</span>':"")=>filas.length?'<ul class="cd-lista">'+filas.map(f=>'<li><b>'+esc(f.codigo)+'</b> · '+esc(f.repartidor||"Sin repartidor")+detalle(f)+(f.lacteos?" · lácteos":"")+'</li>').join("")+'</ul>':'<p class="cd-ok">✓ '+esc(vacio)+'</p>';
 const p=r.pendientes;
 return '<div class="cierre-dia">'+
  '<h2 class="cd-titulo">'+esc(tituloCierre(r))+'</h2>'+
  '<p class="cd-sub">Generado el '+esc(horaES(r.generado))+' · Incidencias anotadas desde las '+esc(horaES(r.desde))+'</p>'+
  (r.sinServidor?'<p class="cd-alerta">⚠ '+esc(r.sinServidor)+'</p>':"")+
  '<div class="cd-cajas">'+caja("Cargas",t.cargas)+caja("Controladas",t.controladas,"ok")+caja("A medias",t.aMedias,"medio")+caja("Sin empezar",t.sinEmpezar,"no")+caja("Sin imprimir",t.sinImprimir,t.sinImprimir?"no":"ok")+caja("Incidencias",t.incidencias,t.incidenciasPendientes?"dif":"")+'</div>'+
  (tl.cargas?'<p class="cd-lacteos">'+esc(resumenLacteosTxt(tl))+'</p>':"")+
  '<h3>1 · Cargas del día ('+t.cargas+')</h3>'+
  (r.cargas.length?tablaCargas(r.cargas):'<p class="cd-sub">No hay cargas para este día y destino.</p>')+
  (tl.cargas?'<h3>Lácteos ('+tl.cargas+')</h3>'+tablaCargas(r.cargasLacteos):"")+
  '<h3>2 · Incidencias de recepción ('+t.incidencias+(t.incidenciasPendientes?' · '+t.incidenciasPendientes+' pendientes':"")+')</h3>'+
  (r.incidencias.length?'<table class="cd-tabla"><thead><tr><th>Carga</th><th>Tipo</th><th>Artículo</th><th>Cantidad</th><th>Estado</th></tr></thead><tbody>'+filasInc+'</tbody></table>':'<p class="cd-ok">✓ No se ha anotado ninguna incidencia en este turno.</p>')+
  '<h3>3 · Lo que falta</h3>'+
  '<h4>Sin controlar ('+p.sinControlar.length+')</h4>'+lista(p.sinControlar,"Todas las cargas están controladas.",f=>' · '+esc(f.control==='Control a medias'?'control a medias':f.preparacion.toLowerCase()))+
  '<h4>Sin imprimir ('+p.sinImprimir.length+')</h4>'+lista(p.sinImprimir,"Todas las cargas están impresas.")+
  '<h4>Faltan por meter en VISURA'+(p.faltanMeter?' ('+p.faltanMeter.length+')':"")+'</h4>'+
  (p.faltanMeter?'<p class="cd-sub">Según el Excel '+esc(p.excel)+'</p>'+lista(p.faltanMeter,"Están todas las del Excel."):'<p class="cd-sub">Para verlo, pulsa «⇄ Comprobar Excel del ERP» y vuelve a abrir el cierre.</p>')+
 '</div>';
}

export const CIERRE_CSS='.cierre-dia{font:14px/1.35 Arial,Helvetica,sans-serif;color:#14202c}.cierre-dia h3{margin:18px 0 6px;font-size:17px;border-bottom:2px solid #0B2647;padding-bottom:3px}.cierre-dia h4{margin:10px 0 4px;font-size:14px}.cd-titulo{margin:0 0 2px;font-size:20px}.cd-sub{color:#5a6875;font-size:12px}.cd-lacteos{background:#e8eefc;border-left:5px solid #0B2647;padding:6px 10px;font-weight:700}.cd-alerta{background:#fff4d6;border:1px solid #e0b44a;border-radius:8px;padding:6px 10px}.cd-cajas{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.cd-caja{flex:1;min-width:90px;border-radius:10px;padding:8px 10px;background:#f3f6fa;border:1px solid #dde5ee}.cd-caja strong{display:block;font-size:24px}.cd-caja.ok{background:#e3f4e8}.cd-caja.medio{background:#e8eefc}.cd-caja.no{background:#fdeceb}.cd-caja.dif{background:#fff4d6}.cd-tabla{width:100%;border-collapse:collapse;font-size:13px}.cd-tabla th,.cd-tabla td{border-bottom:1px solid #dde5ee;padding:5px 4px;text-align:left;vertical-align:top}.cd-tabla th{background:#f3f6fa}.cd-chip{display:inline-block;border-radius:999px;padding:2px 8px;font-weight:700;font-size:12px;color:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}.cd-chip.ok{background:#2e8b57}.cd-chip.dif{background:#c98a00}.cd-chip.medio{background:#2f7fd1}.cd-chip.no{background:#b3402f}.cd-si{color:#2e8b57;font-weight:700}.cd-noimp{color:#b3402f;font-weight:700}.cd-ok{color:#2e8b57}.cd-lista{margin:4px 0;padding-left:20px}.cd-aviso{color:#8a5a00}@media print{.cd-tabla tr{break-inside:avoid}.cierre-dia h3{break-after:avoid}}';

// ---------- PDF (jsPDF) ----------
export function cierrePDF(jsPDF,r){
 const doc=new jsPDF({unit:"mm",format:"a4"});
 const W=210,M=12;let y=M;
 const salto=h=>{if(y+h>285){doc.addPage();y=M;}};
 const linea=(txt,{size=10,bold=false,color=[20,32,44],x=M,ancho=W-2*M}={})=>{
  doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(size);doc.setTextColor(...color);
  const partes=doc.splitTextToSize(String(txt),ancho);
  for(const p of partes){salto(size*0.45);doc.text(p,x,y);y+=size*0.45;}
 };
 const t=r.totales;
 linea(tituloCierre(r),{size:16,bold:true});
 linea("Generado el "+horaES(r.generado)+" · Incidencias anotadas desde las "+horaES(r.desde),{size:9,color:[90,104,117]});
 if(r.sinServidor)linea("Aviso: "+r.sinServidor,{size:9,color:[138,90,0]});
 y+=2;
 linea("Cargas: "+t.cargas+"   ·   Controladas: "+t.controladas+"   ·   A medias: "+t.aMedias+"   ·   Sin empezar: "+t.sinEmpezar+"   ·   Sin imprimir: "+t.sinImprimir+"   ·   Incidencias: "+t.incidencias,{bold:true});
 if(r.totalesLacteos.cargas)linea(resumenLacteosTxt(r.totalesLacteos),{bold:true});
 const seccion=s=>{y+=3;salto(10);linea(s,{size:12,bold:true,color:[11,38,71]});doc.setDrawColor(11,38,71);doc.line(M,y-3,W-M,y-3);y+=1;};
 const tabla=(cols,filas)=>{
  const fila=(vals,bold)=>{
   doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(9);doc.setTextColor(20,32,44);
   const celdas=vals.map((v,i)=>doc.splitTextToSize(String(v??""),cols[i].w-2));
   const h=Math.max(...celdas.map(c=>c.length))*4+1.5;
   salto(h);let x=M;
   celdas.forEach((c,i)=>{doc.text(c,x,y+3);x+=cols[i].w;});
   y+=h;doc.setDrawColor(221,229,238);doc.line(M,y-1,W-M,y-1);
  };
  fila(cols.map(c=>c.t),true);
  for(const f of filas)fila(f,false);
 };
 seccion("1 · Cargas del día ("+t.cargas+")");
 const tablaCargas=cs=>tabla([{t:"Carga",w:30},{t:"Repartidor · matrícula",w:52},{t:"Preparó",w:40},{t:"Control",w:46},{t:"Impresa",w:18}],
  cs.map(f=>[f.codigo,(f.repartidor||"—")+(f.matricula?" · "+f.matricula:""),(f.preparador||"—")+" ("+f.preparacion+")",f.control+(f.diferencias?" · "+f.diferencias+" dif.":""),f.impresa?"Sí":"No"]));
 if(r.cargas.length)tablaCargas(r.cargas);
 else linea("No hay cargas para este día y destino.");
 if(r.cargasLacteos.length){seccion("Lácteos ("+r.cargasLacteos.length+")");tablaCargas(r.cargasLacteos);}
 seccion("2 · Incidencias de recepción ("+t.incidencias+(t.incidenciasPendientes?" · "+t.incidenciasPendientes+" pendientes":"")+")");
 if(r.incidencias.length)tabla([{t:"Carga",w:28},{t:"Tipo",w:22},{t:"Artículo",w:70},{t:"Cantidad",w:22},{t:"Estado",w:44}],
  r.incidencias.map(i=>[i.codigo,i.tipo,i.producto,String(i.cantidad).replace(".",",")+" "+i.unidad,(i.revisada?"Revisada":"Pendiente")+" · "+i.anotadoPor]));
 else linea("No se ha anotado ninguna incidencia en este turno.");
 seccion("3 · Lo que falta");
 const p=r.pendientes;
 const lista=(titulo,filas,vacio)=>{linea(titulo+" ("+filas.length+")",{bold:true});if(!filas.length)linea(vacio,{color:[46,139,87]});for(const f of filas)linea("• "+f.codigo+" · "+(f.repartidor||"Sin repartidor")+(f.aviso?" ("+f.aviso+")":"")+(f.lacteos?" · lácteos":""),{x:M+3});y+=1;};
 lista("Sin controlar",p.sinControlar,"Todas las cargas están controladas.");
 lista("Sin imprimir",p.sinImprimir,"Todas las cargas están impresas.");
 if(p.faltanMeter)lista("Faltan por meter en VISURA (Excel "+p.excel+")",p.faltanMeter,"Están todas las del Excel.");
 else linea("Faltan por meter: no se ha comprobado el Excel del ERP.",{color:[90,104,117]});
 return doc;
}

export function nombreArchivoCierre(r){
 return "Cierre_"+(r.dia||"sin-fecha")+"_"+(r.ruta==="FERROL"?"Ferrol":"Coruna")+".pdf";
}

// ---------- Lectura del servidor (solo lectura) ----------
export async function leerDatosCierre(client,{almacen,codigos,desde}){
 const lista=[...new Set((codigos||[]).filter(c=>CODE.test(c)))];
 const vacio={data:[],error:null};
 const porCodigos=(tabla,campos)=>lista.length?client.from(tabla).select(campos).eq("almacen",almacen).in("codigo",lista).limit(5000):Promise.resolve(vacio);
 const [cargas,cierres,lineas,incidencias,impresiones,lacteas]=await Promise.all([
  porCodigos("visura_p3_cargas","codigo,estado,operario_nombre,cierre_tipo,inicio,fin,actualizado_en"),
  porCodigos("visura_p3_verif_cierres","codigo,incidencias_aceptadas,actor_nombre,en"),
  porCodigos("visura_p3_verif_lineas","codigo,estado"),
  client.from("visura_inc_incidencias").select("codigo,tipo,producto_sku,producto_descripcion,cantidad,unidad,anotado_nombre,anotado_en,estado").eq("almacen",almacen).gte("anotado_en",desde).order("anotado_en",{ascending:false}).limit(500),
  porCodigos("visura_p3_impresiones","codigo,veces,ultima_en"),
  leerCodigosLacteos(client,{almacen,codigos:lista}),
 ]);
 for(const r of [cargas,cierres,lineas,incidencias,impresiones])if(r.error)throw r.error;
 return {cargas:cargas.data||[],cierres:cierres.data||[],lineas:lineas.data||[],lacteas,incidencias:incidencias.data||[],
  impresas:new Map((impresiones.data||[]).map(i=>[i.codigo,i]))};
}
