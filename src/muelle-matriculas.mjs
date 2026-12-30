// «Matrículas» (Jose, 30/12): cada camión con los campos que se imprimen en la hoja de carga
// (repartidor: matrícula y observaciones) y un check de hecho. Solo administración.
// El check se guarda por carga (visura_muelle_checks): si después entra otra carga para un camión
// ya marcado, el camión vuelve a «Faltan» con la carga nueva sin marcar.
import {apodoRepartidor} from "./apodos-repartidores.mjs";
import {diaDeTrabajo} from "./control-cargas-preparacion.mjs";
import {desdeFecha} from "./control-cargas-servidor.mjs";

const limpio=v=>String(v??"").replace(/\s+/g," ").trim();
// Una matrícula siempre lleva números: sin ella, el PDF trae a veces la palabra «Huecos».
export function matriculaValida(v){
 const m=limpio(v).toUpperCase().replace(/[^A-Z0-9]/g,"");
 return /\d/.test(m)?m:"";
}
export function destinoDe(ajuste,cabecera){
 return limpio(ajuste?.destino||cabecera?.destino).toUpperCase()==="FERROL"?"FERROL":"CORUÑA";
}
// Con varias cargas en un camión se enseña una sola observación (Jose, 30/12): si son la misma ruta
// numerada («MALLOS 1», «MALLOS 2»), la de número más bajo; si no, la más larga.
const rutaNumerada=o=>{
 const m=o.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().match(/^([A-ZÑ][A-ZÑ .\-]*?)\s+(\d)(?!\d)/);
 return m&&{nombre:m[1],numero:Number(m[2])};
};
export function observacionPrincipal(observaciones){
 const rutas=observaciones.map(texto=>({texto,...rutaNumerada(texto)})).filter(r=>r.nombre);
 const repetidas=rutas.filter(r=>rutas.some(x=>x.nombre===r.nombre&&x.numero!==r.numero));
 if(repetidas.length)return repetidas.reduce((a,b)=>b.numero<a.numero?b:a).texto;
 return observaciones.reduce((a,b)=>b.length>a.length?b:a,"");
}
// Un grupo por matrícula. Solo Coruña y solo cargas con matrícula (Jose, 30/12).
export function agruparMatriculas(cargas,{dia,hechas=new Set()}){
 const grupos=new Map();
 for(const c of cargas){
  if(!c.matricula||c.fecha!==dia||c.destino!=="CORUÑA")continue;
  const clave=c.matricula;
  if(!grupos.has(clave))grupos.set(clave,{matricula:c.matricula,repartidores:[],cargas:[]});
  const g=grupos.get(clave);
  if(c.repartidor&&!g.repartidores.includes(c.repartidor))g.repartidores.push(c.repartidor);
  g.cargas.push({codigo:c.codigo,observaciones:c.observaciones,hecha:hechas.has(c.codigo)});
 }
 const out=[...grupos.values()];
 for(const g of out){
  g.cargas.sort((a,b)=>a.codigo.localeCompare(b.codigo,"es",{numeric:true}));
  g.hecha=g.cargas.every(c=>c.hecha);
  g.observaciones=observacionPrincipal(g.cargas.map(c=>c.observaciones));
  g.repartidor=g.repartidores.join(" / ");
 }
 return out.sort((a,b)=>(a.repartidor||"~").localeCompare(b.repartidor||"~","es")||a.matricula.localeCompare(b.matricula));
}
export async function leerMatriculas({client,almacen,ahora=new Date()}){
 const [cargas,cabeceras,ajustes,checks]=await Promise.all([
  client.from("kontrola_cargas").select("codigo,fecha,matricula,repartidor,estado,archivado").eq("almacen",almacen).gte("fecha",desdeFecha(ahora)).limit(1000),
  client.from("visura_p3_cabeceras").select("codigo,repartidor,observaciones,destino").eq("almacen",almacen).gte("actualizado_en",desdeFecha(ahora,30)).limit(1000),
  client.from("visura_p3_ajustes").select("codigo,destino").eq("almacen",almacen).gte("actualizado_en",desdeFecha(ahora,30)).limit(1000),
  client.from("visura_muelle_checks").select("codigo").gte("hecha_en",desdeFecha(ahora,30)).limit(1000)
 ]);
 // Sin alguna de las lecturas la lista saldría incompleta o sin marcar: mejor avisar.
 for(const r of [cargas,cabeceras,ajustes,checks])if(r.error)throw r.error;
 const cab=new Map(cabeceras.data.map(c=>[c.codigo,c])),aj=new Map(ajustes.data.map(a=>[a.codigo,a]));
 return {hechas:new Set(checks.data.map(c=>c.codigo)),
  cargas:cargas.data.filter(r=>!r.archivado&&r.estado!=="descartada").map(r=>{
   const c=cab.get(r.codigo);
   return {codigo:r.codigo,fecha:r.fecha,matricula:matriculaValida(r.matricula),destino:destinoDe(aj.get(r.codigo),c),
    repartidor:apodoRepartidor(limpio(c?.repartidor||r.repartidor)),observaciones:limpio(c?.observaciones)};
  })};
}
export async function guardarCheck({client,codigos,hecha}){
 const tabla=client.from("visura_muelle_checks");
 const {error}=hecha
  ?await tabla.upsert(codigos.map(codigo=>({codigo})),{onConflict:"usuario_id,codigo",ignoreDuplicates:true})
  :await tabla.delete().in("codigo",codigos);
 if(error)throw error;
}

const el=(tag,clase,texto)=>{const e=document.createElement(tag);if(clase)e.className=clase;if(texto!==undefined)e.textContent=texto;return e;};
export function montarMatriculas({raiz,contexto,textoError=e=>e?.message||String(e),cada=20000}){
 let datos=null,dia="",serial=0,guardando=0;
 const estado=el("p","status");estado.setAttribute("role","status");estado.setAttribute("aria-live","polite");
 const fecha=el("input");fecha.type="date";fecha.setAttribute("aria-label","Fecha de carga");
 const lista=el("div","mm-lista"),barra=el("div","mm-barra");
 barra.append(fecha);raiz.replaceChildren(barra,estado,lista);
 const avisar=(texto="",error=false)=>{estado.textContent=texto;estado.className="status"+(error?" error":"");};
 const visible=()=>!raiz.closest("[hidden]")&&document.visibilityState==="visible";
 fecha.addEventListener("change",()=>{if(!fecha.value)fecha.value=dia;dia=fecha.value;pintar();});
 function tarjeta(g){
  const b=el("button","mm-tarjeta"+(g.hecha?" mm-hecha":""));b.type="button";
  b.setAttribute("role","checkbox");b.setAttribute("aria-checked",g.hecha?"true":g.cargas.some(c=>c.hecha)?"mixed":"false");
  const cuerpo=el("span","mm-cuerpo");
  cuerpo.append(el("b","mm-matricula",(g.repartidor||"SIN REPARTIDOR")+": "+g.matricula));
  const n=g.cargas.length,sin=g.cargas.filter(c=>!c.hecha).length;
  if(n>1)cuerpo.append(el("small","",n+" cargas"+(sin&&sin<n?" · "+(sin===1?"1 sin marcar":sin+" sin marcar"):"")));
  // El hueco invisible tras cada «+» deja partir la línea ahí y no a mitad de palabra.
  cuerpo.append(el("span","mm-observaciones"+(g.observaciones?"":" mm-vacia"),(g.observaciones||"Sin observaciones").replace(/\+/g,"+\u200b")));
  const caja=el("span","mm-check",g.hecha?"✓":"");caja.setAttribute("aria-hidden","true");
  b.append(caja,cuerpo);
  b.addEventListener("click",()=>{void marcar(g,b);});
  return b;
 }
 function pintar(){
  if(!datos)return;
  fecha.value=dia;
  const grupos=agruparMatriculas(datos.cargas,{dia,hechas:datos.hechas});
  lista.replaceChildren();
  if(!grupos.length){lista.append(el("p","muted","No hay matrículas de Coruña con esta fecha."));return;}
  for(const [titulo,parte] of [["Faltan",grupos.filter(g=>!g.hecha)],["Hechas",grupos.filter(g=>g.hecha)]]){
   lista.append(el("h2","",titulo+" ("+parte.length+")"));
   if(parte.length)lista.append(...parte.map(tarjeta));else lista.append(el("p","muted",titulo==="Faltan"?"No falta ninguna.":"Todavía ninguna."));
  }
 }
 async function marcar(g,boton){
  const {client}=contexto(),hecha=!g.hecha,actuales=datos;
  serial++;guardando++;boton.disabled=true;avisar("Guardando…");
  try{
   const codigos=g.cargas.map(c=>c.codigo);
   await guardarCheck({client,codigos,hecha});
   if(datos!==actuales)return;
   for(const c of codigos)hecha?datos.hechas.add(c):datos.hechas.delete(c);
   avisar();
  }catch(error){avisar("No se ha guardado "+g.matricula+": "+textoError(error)+". Vuelve a pulsarla.",true);}
  finally{guardando--;pintar();}
 }
 async function cargar({silencio=false}={}){
  const {client,almacen}=contexto();
  if(!client||guardando)return;
  const mio=++serial;
  if(!silencio)avisar("Cargando…");
  try{
   const nuevos=await leerMatriculas({client,almacen});
   if(mio!==serial)return;
   datos=nuevos;
   dia||=diaDeTrabajo(new Date(),datos.cargas);
   avisar();pintar();
  }catch(error){if(mio===serial)avisar("No se ha podido actualizar: "+textoError(error)+".",true);}
 }
 setInterval(()=>{if(visible())void cargar({silencio:true});},cada);
 document.addEventListener("visibilitychange",()=>{if(visible())void cargar({silencio:true});});
 return {abrir(){datos=null;dia="";lista.replaceChildren();return cargar();}};
}
