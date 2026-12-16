// VISURA PREPARA · Control de incidencias al volver el camión (lógica sin pantalla).
// Las reglas definitivas las aplica Supabase; aquí solo se ayuda al usuario a no equivocarse.
export const TIPOS=Object.freeze([
 {id:"falta",label:"Falta",ayuda:"Faltó mercancía",icon:"➖"},
 {id:"cambiado",label:"Cambiado",ayuda:"Se cargó otro producto",icon:"🔁"},
 {id:"sobrante",label:"Sobrante",ayuda:"Volvió mercancía de más",icon:"➕"},
 {id:"rotura",label:"Rotura",ayuda:"Producto roto",icon:"💥"}
]);
export const RESULTADOS=Object.freeze([
 {id:"falto_almacen",label:"Faltó en almacén"},
 {id:"error_preparacion",label:"Error de preparación"},
 {id:"error_reparto",label:"Error de reparto"},
 {id:"otro",label:"Otro"}
]);
export const ROLES_REVISION=Object.freeze(["responsable","administrador"]);
export const puedeRevisar=perfil=>Boolean(perfil?.activo!==false&&ROLES_REVISION.includes(perfil?.rol));
export const tipoLabel=id=>TIPOS.find(t=>t.id===id)?.label||id;
export const resultadoLabel=id=>RESULTADOS.find(r=>r.id===id)?.label||"";
const CODE=/^LP[0-9]{2}-[0-9]{4,6}$/;

// Une las cargas de este móvil con su fila del servidor (mismo código y mismo PDF).
export function cargasServidorPorId(locales,filas){
 const porClave=new Map();
 for(const f of filas||[])if(f&&CODE.test(String(f.codigo||"")))porClave.set(f.codigo+"|"+String(f.pdf_hash||"").toLowerCase(),f);
 const out=new Map();
 for(const l of locales||[]){
  const f=porClave.get(String(l?.id||"")+"|"+String(l?.pdfHash||"").toLowerCase());
  if(f)out.set(l.id,f);
 }
 return out;
}
export const cargaAdmiteIncidencias=fila=>fila?.estado==="finalizada";

// Productos de la carga para elegir rápido. Si un código sale en varias líneas, se suman.
// "preparada" es la cantidad que figura en la carga: es la referencia, NO el stock.
export function productosDeCarga(load){
 const vistos=new Map();
 for(const p of load?.products||[]){
  const sku=String(p?.sku||"").trim().toUpperCase();
  if(!sku)continue;
  const qty=Number(p.qty);
  const prev=vistos.get(sku);
  if(prev){if(Number.isFinite(qty))prev.preparada=Math.round((prev.preparada+qty)*1000)/1000;continue;}
  vistos.set(sku,{sku,descripcion:String(p.description||"").trim(),unidad:String(p.unit||"").trim(),preparada:Number.isFinite(qty)?qty:0});
 }
 return [...vistos.values()];
}
export function buscarProductos(productos,texto,max=30){
 const q=String(texto||"").trim().toLocaleLowerCase("es-ES");
 if(!q)return productos.slice(0,max);
 return productos.filter(p=>(p.sku+" "+p.descripcion).toLocaleLowerCase("es-ES").includes(q)).slice(0,max);
}

export function cantidadValida(texto,{cero=false}={}){
 const s=String(texto??"").trim().replace(",",".");
 if(!/^\d+(\.\d{1,3})?$/.test(s))return null;
 const n=Number(s);
 return (cero?n>=0:n>0)&&n<=100000?n:null;
}
export const usaDiferencia=tipo=>tipo==="falta"||tipo==="sobrante";
// Cantidad preparada de referencia: la de la carga; en sobrante fuera de carga, 0.
export function preparadaDe(b){
 const p=b?.producto?.preparada;
 if(Number.isFinite(p))return p;
 return b?.tipo==="sobrante"?0:null;
}
// Diferencia en falta/sobrante; null si aún no se puede calcular.
export function diferencia(b){
 if(!usaDiferencia(b?.tipo))return null;
 const prep=preparadaDe(b),rec=cantidadValida(b?.cantidad,{cero:true});
 if(prep===null||rec===null)return null;
 return Math.round(Math.abs(prep-rec)*1000)/1000;
}
// Devuelve lista de errores en lenguaje sencillo; vacía si todo está bien.
export function validarBorrador(b){
 const e=[];
 if(!TIPOS.some(t=>t.id===b?.tipo))e.push("Elige el tipo de incidencia.");
 if(!String(b?.producto?.sku||"").trim())e.push(b?.tipo==="cambiado"?"Indica el producto que debía ir.":"Elige el producto.");
 if(usaDiferencia(b?.tipo)){
  const prep=preparadaDe(b),rec=cantidadValida(b?.cantidad,{cero:true});
  if(rec===null)e.push("Escribe la cantidad recibida.");
  else if(b.tipo==="falta"&&prep===null)e.push("Para una falta elige un producto de la carga.");
  else if(b.tipo==="falta"&&rec>=prep)e.push("En una falta la cantidad recibida debe ser menor que la preparada ("+fmtCantidad(prep)+").");
  else if(b.tipo==="sobrante"&&rec<=prep)e.push("En un sobrante la cantidad recibida debe ser mayor que la preparada ("+fmtCantidad(prep)+").");
 }else if(cantidadValida(b?.cantidad)===null)e.push("Pon una cantidad mayor que cero.");
 if(b?.tipo==="cambiado"){
  const err=String(b?.erroneo?.sku||"").trim().toUpperCase();
  if(!err)e.push("Indica el producto que se metió por error.");
  else if(err===String(b?.producto?.sku||"").trim().toUpperCase())e.push("El producto que se metió debe ser distinto del que debía ir.");
 }
 if(String(b?.comentario||"").length>500)e.push("El comentario es demasiado largo (máximo 500 letras).");
 return e;
}
export function parametrosAnotar(b,cargaId,operationId){
 const cambiado=b.tipo==="cambiado";
 return {p_operation_id:operationId,p_carga_id:cargaId,p_tipo:b.tipo,
  p_sku:String(b.producto.sku).trim().toUpperCase(),p_descripcion:String(b.producto.descripcion||"").trim(),
  p_preparada:Number.isFinite(b.producto.preparada)?b.producto.preparada:null,
  p_cantidad:cantidadValida(b.cantidad,{cero:usaDiferencia(b.tipo)}),p_unidad:String(b.producto.unidad||"").trim(),
  p_comentario:String(b.comentario||"").trim(),
  p_erroneo_sku:cambiado?String(b.erroneo.sku).trim().toUpperCase():null,
  p_erroneo_descripcion:cambiado?String(b.erroneo.descripcion||"").trim():null};
}

const fmtFecha=new Intl.DateTimeFormat("es-ES",{day:"2-digit",month:"2-digit",year:"numeric",timeZone:"Europe/Madrid"});
const fmtHora=new Intl.DateTimeFormat("es-ES",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Madrid"});
export function fechaHora(iso){
 const d=new Date(iso);
 return Number.isFinite(d.getTime())?fmtFecha.format(d)+" "+fmtHora.format(d):"—";
}
export function fechaCorta(iso){
 const d=new Date(iso);
 return Number.isFinite(d.getTime())?fmtFecha.format(d):"—";
}
export function fmtCantidad(n){
 const v=Number(n);
 return Number.isFinite(v)?v.toLocaleString("es-ES",{maximumFractionDigits:3}):"—";
}

// Reduce una foto del móvil a JPEG de tamaño razonable (máx. 1600 px de lado).
export function medidasFoto(ancho,alto,max=1600){
 const lado=Math.max(ancho,alto);
 if(!(lado>max))return {ancho,alto};
 const f=max/lado;
 return {ancho:Math.round(ancho*f),alto:Math.round(alto*f)};
}

export function resumenPorTipo(filas){
 const out=Object.fromEntries(TIPOS.map(t=>[t.id,0]));
 for(const f of filas||[])if(f.tipo in out)out[f.tipo]++;
 return out;
}
export function csvResumen(filas){
 const cab=["Fecha","Carga","Preparador","Tipo","Producto","Descripción","Producto metido por error","Cantidad preparada","Cantidad recibida","Cantidad afectada","Unidad","Anotado por","Comentario","Estado","Resultado","Comentario revisión"];
 const q=v=>{const s=String(v??"");return /[;"\n\r]/.test(s)||/^[=+\-@]/.test(s)?'"'+(/^[=+\-@]/.test(s)?"'":"")+s.replace(/"/g,'""')+'"':s;};
 const lineas=(filas||[]).map(f=>[fechaHora(f.anotado_en),f.codigo,f.preparador||"",tipoLabel(f.tipo),f.producto_sku,f.producto_descripcion,
  f.erroneo_sku?f.erroneo_sku+" "+(f.erroneo_descripcion||""):"",f.cantidad_preparada==null?"":fmtCantidad(f.cantidad_preparada),f.cantidad_recibida==null?"":fmtCantidad(f.cantidad_recibida),fmtCantidad(f.cantidad),f.unidad,f.anotado_nombre,f.comentario,
  f.estado==="revisada"?"Revisada":"Pendiente de revisar",resultadoLabel(f.resultado),f.revision_comentario].map(q).join(";"));
 return "﻿"+[cab.join(";"),...lineas].join("\r\n");
}
