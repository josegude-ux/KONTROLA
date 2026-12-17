// Informe de preparadores del día · panel de cargas de VISURA PREPARA (solo responsable/admin).
// Solo LEE datos del servidor: no cambia cargas, tiempos ni preparadores.
// Solo cargas de CORUÑA (decisión de Jose 17/12): las de Ferrol se dejan fuera.
// Por cada preparador: cargas, kilos, cajas, botellas, barriles, otros bultos y % del total de bultos del día.
// Una carga = un preparador (el que eligió el controlador al empezarla). Nunca se reparte entre dos.
const CODE=/^LP[0-9]{2}-[0-9]{4,6}$/;
export const SIN_PREPARADOR="Sin preparador";
// Unidades que NO son bultos: los kilos a granel y los palés.
const NO_BULTO=new Set(["KG","PALET"]);

const texto=v=>String(v??"").trim();
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};

// Cuenta los bultos de una carga por tipo a partir de sus líneas de mercancía.
export function bultosPorTipo(productos){
 const r={cajas:0,botellas:0,barriles:0,otros:0};
 for(const p of Array.isArray(productos)?productos:[]){
  const q=num(p?.qty??p?.cantidad);if(q<=0)continue;
  const u=texto(p?.unit??p?.unidad).toUpperCase();
  if(NO_BULTO.has(u))continue;
  if(u==="CAJA")r.cajas+=q;else if(u==="BOTELLA")r.botellas+=q;else if(u==="BARRIL")r.barriles+=q;else r.otros+=q;
 }
 r.bultos=r.cajas+r.botellas+r.barriles+r.otros;
 return r;
}

/**
 * dia: 'AAAA-MM-DD' (día de trabajo). cargas: filas de kontrola_cargas del día {codigo,peso_kg,productos}.
 * preparacion: filas de visura_p3_cargas {codigo,estado,operario_nombre,actualizado_en}.
 * mixtas: Set de códigos cuya hoja mezcla almacenes (su peso es el de todo el camión).
 * ferrol: Set de códigos con destino Ferrol (los sabe el panel por el camión o el destino puesto a mano): no cuentan.
 */
export function resumenPreparadores({dia="",cargas=[],preparacion=[],mixtas=new Set(),ferrol=new Set(),ahora=new Date(),sinServidor=""}={}){
 const prep=new Map();
 for(const f of preparacion||[]){
  const c=texto(f.codigo);if(!CODE.test(c))continue;
  const prev=prep.get(c);
  if(!prev||String(f.actualizado_en||"")>String(prev.actualizado_en||""))prep.set(c,f);
 }
 const grupos=new Map(),vistos=new Set();
 let sinEmpezar=0,deFerrol=0;
 for(const c of cargas||[]){
  const codigo=texto(c.codigo);
  if(!CODE.test(codigo)||vistos.has(codigo))continue;
  vistos.add(codigo);
  const p=prep.get(codigo);
  if(ferrol.has(codigo)||texto(p?.ruta).toUpperCase()==="FERROL"){deFerrol++;continue;}
  const empezada=p&&(p.estado==="en_preparacion"||p.estado==="finalizada");
  if(!empezada){sinEmpezar++;continue;}
  const nombre=texto(p.operario_nombre)||SIN_PREPARADOR;
  if(!grupos.has(nombre))grupos.set(nombre,{nombre,cargas:0,enCurso:0,kg:0,mixtas:0,cajas:0,botellas:0,barriles:0,otros:0,bultos:0,pct:0,codigos:[]});
  const g=grupos.get(nombre),b=bultosPorTipo(c.productos);
  g.cargas++;if(p.estado==="en_preparacion")g.enCurso++;
  g.kg+=num(c.peso_kg);if(mixtas.has(codigo))g.mixtas++;
  for(const k of ["cajas","botellas","barriles","otros","bultos"])g[k]+=b[k];
  g.codigos.push(codigo);
 }
 const filas=[...grupos.values()];
 const total={cargas:0,enCurso:0,kg:0,mixtas:0,cajas:0,botellas:0,barriles:0,otros:0,bultos:0};
 for(const g of filas)for(const k of Object.keys(total))total[k]+=g[k];
 for(const g of filas)g.pct=total.bultos?g.bultos*100/total.bultos:0;
 // De más a menos bultos; «Sin preparador» siempre al final.
 filas.sort((a,b)=>(a.nombre===SIN_PREPARADOR)-(b.nombre===SIN_PREPARADOR)||b.bultos-a.bultos||a.nombre.localeCompare(b.nombre,"es"));
 return {dia,generado:ahora.toISOString(),sinServidor,filas,total,sinEmpezar,deFerrol};
}

// ---------- Presentación ----------
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fechaES=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||"")?d.split("-").reverse().join("/"):"sin fecha";
const n0=n=>String(Math.round(num(n))).replace(/\B(?=(\d{3})+(?!\d))/g,".");
export const pctTxt=n=>(Math.round(num(n)*10)/10).toLocaleString("es-ES",{minimumFractionDigits:1,maximumFractionDigits:1})+" %";
const horaES=iso=>{const d=new Date(iso);return Number.isNaN(d.getTime())?"":d.toLocaleString("es-ES",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});};

export function tituloInforme(r){return "Informe de preparadores · Coruña · "+fechaES(r.dia);}

function notas(r){
 const out=[];
 const sp=r.filas.find(f=>f.nombre===SIN_PREPARADOR);
 if(sp)out.push(sp.cargas+(sp.cargas===1?" carga se controló":" cargas se controlaron")+" sin elegir preparador: cuentan en el total pero no se pueden atribuir a nadie.");
 if(r.total.enCurso)out.push(r.total.enCurso+(r.total.enCurso===1?" carga sigue":" cargas siguen")+" en preparación: ya cuentan para su preparador.");
 if(r.total.mixtas)out.push("Kilos: "+r.total.mixtas+(r.total.mixtas===1?" carga lleva":" cargas llevan")+" mercancía de otro almacén y su peso es el de todo el camión (marcado con *).");
 if(r.deFerrol)out.push(r.deFerrol+(r.deFerrol===1?" carga de Ferrol no cuenta.":" cargas de Ferrol no cuentan."));
 if(r.sinEmpezar)out.push(r.sinEmpezar+(r.sinEmpezar===1?" carga del día sin empezar no cuenta.":" cargas del día sin empezar no cuentan."));
 return out;
}

export function informeHTML(r){
 const t=r.total;
 const fila=(f,total=false)=>{const T=total?"th":"td",c=v=>"<"+T+">"+v+"</"+T+">";return '<tr'+(total?' class="ip-total"':(f.nombre===SIN_PREPARADOR?' class="ip-sin"':""))+'><'+T+' class="ip-nom">'+esc(total?"TOTAL":f.nombre)+'</'+T+'>'+c("<b>"+(total?"100 %":pctTxt(f.pct))+"</b>")+c("<b>"+n0(f.bultos)+"</b>")+c(n0(f.cajas))+c(n0(f.botellas))+c(n0(f.barriles))+c(n0(f.otros))+c(n0(f.kg)+(f.mixtas?"*":""))+c(f.cargas)+'</tr>';};
 const th=(largo,corto)=>'<th><span class="ip-l">'+largo+'</span><span class="ip-c">'+corto+'</span></th>';
 const barras=r.filas.map(f=>'<div class="ip-barra'+(f.nombre===SIN_PREPARADOR?" ip-sin":"")+'"><span class="ip-bn">'+esc(f.nombre)+'</span><span class="ip-bt"><i style="width:'+Math.max(0,Math.min(100,f.pct)).toFixed(1)+'%"></i></span><span class="ip-bp">'+pctTxt(f.pct)+'</span></div>').join("");
 return '<div class="informe-prep">'+
  '<h2 class="ip-titulo">'+esc(tituloInforme(r))+'</h2>'+
  '<p class="ip-sub">Solo cargas de Coruña · Generado el '+esc(horaES(r.generado))+' · % sobre el total de bultos del día</p>'+
  (r.sinServidor?'<p class="ip-alerta">⚠ '+esc(r.sinServidor)+'</p>':"")+
  (r.filas.length?
   '<div class="ip-scroll"><table class="ip-tabla"><thead><tr><th class="ip-nom">Preparador</th>'+th("% total","%")+th("Bultos","Bultos")+th("Cajas","Cajas")+th("Botellas","Bot.")+th("Barriles","Barr.")+th("Otros","Otros")+th("Kilos","Kg")+th("Cargas","Carg.")+'</tr></thead><tbody>'+
   r.filas.map(f=>fila(f)).join("")+fila(t,true)+'</tbody></table></div>'+
   '<div class="ip-grafica">'+barras+'</div>'
  :'<p class="ip-sub">Todavía no hay cargas empezadas en este día de trabajo.</p>')+
  (notas(r).length?'<ul class="ip-notas">'+notas(r).map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul>':"")+
  acumuladoHTML(r.acumulado)+
 '</div>';
}

export const INFORME_CSS_BASE='.informe-prep{font:14px/1.35 Arial,Helvetica,sans-serif;color:#14202c}.ip-titulo{margin:0 0 2px;font-size:20px}.ip-sub{color:#5a6875;font-size:12px;margin:0 0 10px}.ip-alerta{background:#fff4d6;border:1px solid #e0b44a;border-radius:8px;padding:6px 10px}.ip-tabla{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}.ip-tabla th,.ip-tabla td{border-bottom:1px solid #dde5ee;padding:6px 5px;text-align:right;white-space:nowrap}.ip-tabla thead th{border-bottom:2px solid #0B2647;font-size:12px}.ip-tabla .ip-nom{text-align:left;white-space:normal}.ip-tabla tr.ip-sin td{color:#8a5a00}.ip-tabla tr.ip-total th{border-top:2px solid #0B2647;border-bottom:0}.ip-grafica{margin:14px 0 6px}.ip-barra{display:grid;grid-template-columns:minmax(90px,150px) 1fr 58px;gap:8px;align-items:center;margin:5px 0;font-size:13px}.ip-bn{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ip-bt{background:#eef2f6;border-radius:4px;height:16px;overflow:hidden}.ip-bt i{display:block;height:100%;background:#0B2647}.ip-barra.ip-sin .ip-bt i{background:#c9a24a}.ip-bp{text-align:right;font-variant-numeric:tabular-nums}.ip-notas{color:#5a6875;font-size:12px;padding-left:18px;margin:10px 0 0}.ip-scroll{overflow-x:auto}.ip-c{display:none}@media (max-width:620px){.ip-l{display:none}.ip-c{display:inline}.ip-tabla{font-size:11.5px}.ip-tabla th,.ip-tabla td{padding:5px 2px}.ip-tabla thead th{font-size:10.5px}.ip-barra{grid-template-columns:110px 1fr 52px}}';

// ---------- PDF (jsPDF) ----------
export function informePDF(jsPDF,r){
 const doc=new jsPDF({unit:"mm",format:"a4"});
 const W=210,M=12;let y=M+4;
 const color=c=>doc.setTextColor(...c);
 doc.setFont("helvetica","bold");doc.setFontSize(16);color([20,32,44]);doc.text(tituloInforme(r),M,y);y+=6;
 doc.setFont("helvetica","normal");doc.setFontSize(9);color([90,104,117]);
 doc.text("Solo cargas de Coruña · Generado el "+horaES(r.generado)+" · % sobre el total de bultos del día",M,y);y+=6;
 if(r.sinServidor){color([138,90,0]);doc.text(doc.splitTextToSize("Aviso: "+r.sinServidor,W-2*M),M,y);y+=8;}
 if(!r.filas.length){color([20,32,44]);doc.setFontSize(11);doc.text("Todavía no hay cargas empezadas en este día de trabajo.",M,y);acumuladoPDF(doc,r.acumulado,y+10);return doc;}
 const cols=[{t:"Preparador",w:46,l:true},{t:"% total",w:21},{t:"Bultos",w:18},{t:"Cajas",w:17},{t:"Botellas",w:18},{t:"Barriles",w:17},{t:"Otros",w:14},{t:"Kilos",w:20},{t:"Cargas",w:15}];
 const fila=(vals,bold,linea=[221,229,238])=>{
  doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(10);
  let x=M;cols.forEach((c,i)=>{const v=String(vals[i]);if(c.l)doc.text(doc.splitTextToSize(v,c.w-2)[0],x,y);else doc.text(v,x+c.w-1,y,{align:"right"});x+=c.w;});
  y+=2.5;doc.setDrawColor(...linea);doc.line(M,y,W-M,y);y+=4.5;
 };
 const vals=(f,total)=>[total?"TOTAL":f.nombre,total?"100 %":pctTxt(f.pct),n0(f.bultos),n0(f.cajas),n0(f.botellas),n0(f.barriles),n0(f.otros),n0(f.kg)+(f.mixtas?"*":""),f.cargas];
 color([20,32,44]);fila(cols.map(c=>c.t),true,[11,38,71]);
 for(const f of r.filas){color(f.nombre===SIN_PREPARADOR?[138,90,0]:[20,32,44]);fila(vals(f),false);}
 color([20,32,44]);fila(vals(r.total,true),true,[255,255,255]);
 // Gráfica de barras: % de bultos por preparador.
 y+=2;doc.setFont("helvetica","bold");doc.setFontSize(11);doc.text("Reparto de bultos",M,y);y+=5;
 const xb=M+48,wb=W-2*M-48-20;
 for(const f of r.filas){
  if(y>280){doc.addPage();y=M+4;}
  doc.setFont("helvetica","normal");doc.setFontSize(9);color([20,32,44]);
  doc.text(doc.splitTextToSize(f.nombre,46)[0],M,y);
  doc.setFillColor(238,242,246);doc.rect(xb,y-3.2,wb,4,"F");
  if(f.nombre===SIN_PREPARADOR)doc.setFillColor(201,162,74);else doc.setFillColor(11,38,71);
  const w=wb*Math.max(0,Math.min(100,f.pct))/100;if(w>0)doc.rect(xb,y-3.2,w,4,"F");
  doc.text(pctTxt(f.pct),W-M,y,{align:"right"});y+=6;
 }
 const ns=notas(r);
 if(ns.length){y+=2;doc.setFontSize(8.5);color([90,104,117]);for(const x of ns){const p=doc.splitTextToSize("• "+x,W-2*M);if(y+p.length*4>287){doc.addPage();y=M+4;}doc.text(p,M,y);y+=p.length*4;}}
 y+=6;acumuladoPDF(doc,r.acumulado,y);
 return doc;
}
export function nombreArchivoInforme(r){return "Preparadores_Coruna_"+(r.dia||"sin-fecha")+".pdf";}

// ---------- Lectura del servidor (solo lectura) ----------
export async function leerDatosInforme(client,{almacen,dia}){
 const cargas=await client.from("kontrola_cargas").select("codigo,peso_kg,productos,archivado").eq("almacen",almacen).eq("fecha",dia).limit(1000);
 if(cargas.error)throw cargas.error;
 const filas=(cargas.data||[]).filter(c=>c.archivado!==true&&CODE.test(texto(c.codigo)));
 const codigos=[...new Set(filas.map(c=>texto(c.codigo)))];
 let preparacion=[];
 if(codigos.length){
  const p=await client.from("visura_p3_cargas").select("codigo,estado,operario_nombre,ruta,actualizado_en").eq("almacen",almacen).in("codigo",codigos).limit(5000);
  if(p.error)throw p.error;preparacion=p.data||[];
 }
 return {cargas:filas,preparacion};
}

// ---------- Acumulado: semana, mes y año (desde el servidor, todo el año) ----------
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
// Semana de lunes a domingo, mes natural y año natural del día de trabajo, hasta ese día incluido.
export function periodosAcumulado(dia){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(dia||""))return [];
 const [y,m,d]=dia.split("-").map(Number),f=new Date(y,m-1,d);
 const lunes=new Date(y,m-1,d-((f.getDay()+6)%7));
 return [{clave:"semana",etiqueta:"Semana",desde:iso(lunes),hasta:dia},
  {clave:"mes",etiqueta:"Mes",desde:dia.slice(0,8)+"01",hasta:dia},
  {clave:"anio",etiqueta:"Año "+y,desde:y+"-01-01",hasta:dia}];
}
// periodos: [{clave,etiqueta,desde,hasta,filas:[{nombre,cargas,kg,cajas,botellas,barriles,otros}]}] (filas de la función del servidor).
export function resumenAcumulado(periodos=[]){
 const nombres=new Set(),porPeriodo=[];
 for(const p of periodos){
  const m=new Map();let total=0;
  for(const f of p.filas||[]){
   const nombre=texto(f.nombre)||SIN_PREPARADOR;
   const b=num(f.cajas)+num(f.botellas)+num(f.barriles)+num(f.otros);
   const prev=m.get(nombre)||{bultos:0,kg:0,cargas:0};
   m.set(nombre,{bultos:prev.bultos+b,kg:prev.kg+num(f.kg),cargas:prev.cargas+num(f.cargas)});
   total+=b;nombres.add(nombre);
  }
  for(const v of m.values())v.pct=total?v.bultos*100/total:0;
  porPeriodo.push({...p,m,total});
 }
 const ultimo=porPeriodo[porPeriodo.length-1];
 const orden=[...nombres].sort((a,b)=>(a===SIN_PREPARADOR)-(b===SIN_PREPARADOR)||(ultimo?.m.get(b)?.bultos||0)-(ultimo?.m.get(a)?.bultos||0)||a.localeCompare(b,"es"));
 return {periodos:porPeriodo.map(p=>({clave:p.clave,etiqueta:p.etiqueta,desde:p.desde,hasta:p.hasta,total:p.total})),
  filas:orden.map(nombre=>({nombre,valores:porPeriodo.map(p=>p.m.get(nombre)||{bultos:0,kg:0,cargas:0,pct:0})}))};
}
const desdeES=d=>fechaES(d).slice(0,5);
export function acumuladoHTML(a){
 if(!a)return "";
 if(a.error)return '<h3 class="ip-h3">Acumulado</h3><p class="ip-alerta">⚠ '+esc(a.error)+'</p>';
 if(!a.filas.length)return '<h3 class="ip-h3">Acumulado</h3><p class="ip-sub">Todavía no hay cargas empezadas en estos periodos.</p>';
 const cab=a.periodos.map(p=>'<th>'+esc(p.etiqueta)+'<div class="ip-mini">desde '+esc(desdeES(p.desde))+'</div></th>').join("");
 const filas=a.filas.map(f=>'<tr'+(f.nombre===SIN_PREPARADOR?' class="ip-sin"':"")+'><td class="ip-nom">'+esc(f.nombre)+'</td>'+f.valores.map(v=>'<td><b>'+pctTxt(v.pct)+'</b><div class="ip-mini">'+n0(v.bultos)+' bultos</div></td>').join("")+'</tr>').join("");
 const tot='<tr class="ip-total"><th class="ip-nom">TOTAL</th>'+a.periodos.map(p=>'<th>100 %<div class="ip-mini">'+n0(p.total)+' bultos</div></th>').join("")+'</tr>';
 return '<h3 class="ip-h3">Acumulado (% de bultos)</h3><div class="ip-scroll"><table class="ip-tabla ip-acum"><thead><tr><th class="ip-nom">Preparador</th>'+cab+'</tr></thead><tbody>'+filas+tot+'</tbody></table></div>';
}
const ACUMULADO_CSS='.ip-h3{margin:18px 0 6px;font-size:16px;border-bottom:2px solid #0B2647;padding-bottom:3px}.ip-mini{font-size:11px;color:#5a6875;font-weight:normal}.ip-acum td,.ip-acum th{vertical-align:top}';
export async function leerAcumulado(client,{almacen,dia,excluir=[]}){
 const periodos=periodosAcumulado(dia);
 const res=await Promise.all(periodos.map(p=>client.rpc("visura_p3_informe_preparadores",{p_almacen:almacen,p_desde:p.desde,p_hasta:p.hasta,p_excluir:[...excluir]})));
 for(const r of res)if(r.error)throw r.error;
 return periodos.map((p,i)=>({...p,filas:res[i].data||[]}));
}
// PDF: tabla compacta del acumulado debajo de la gráfica.
export function acumuladoPDF(doc,a,yIni){
 let y=yIni;const W=210,M=12;
 if(!a||!a.filas?.length){return y;}
 if(y>240){doc.addPage();y=M+4;}
 doc.setFont("helvetica","bold");doc.setFontSize(11);doc.setTextColor(20,32,44);doc.text("Acumulado (% de bultos)",M,y);y+=6;
 const wN=56,wP=(W-2*M-wN)/a.periodos.length;
 const fila=(vals,bold,color=[20,32,44])=>{
  if(y>285){doc.addPage();y=M+4;}
  doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(9.5);doc.setTextColor(...color);
  doc.text(doc.splitTextToSize(String(vals[0]),wN-2)[0],M,y);
  vals.slice(1).forEach((v,i)=>doc.text(String(v),M+wN+wP*(i+1)-1,y,{align:"right"}));
  y+=2.5;doc.setDrawColor(221,229,238);doc.line(M,y,W-M,y);y+=4.5;
 };
 fila(["Preparador",...a.periodos.map(p=>p.etiqueta+" (desde "+desdeES(p.desde)+")")],true);
 for(const f of a.filas)fila([f.nombre,...f.valores.map(v=>pctTxt(v.pct)+" · "+n0(v.bultos))],false,f.nombre===SIN_PREPARADOR?[138,90,0]:[20,32,44]);
 fila(["TOTAL bultos",...a.periodos.map(p=>n0(p.total))],true);
 return y;
}
export const INFORME_CSS=INFORME_CSS_BASE+ACUMULADO_CSS;
