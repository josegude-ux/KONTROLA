// Control de Cargas: cargas publicadas leídas del servidor (kontrola_cargas), para que cualquier
// móvil las vea aunque nunca haya abierto el panel de hojas de carga. Solo lectura.
import {sourceSignature} from "./control-cargas-checklist.mjs";

export const DIAS_SERVIDOR=7;
const LP=/^LP\d{2}-\d{4,6}$/;
const HASH=/^[a-f0-9]{64}$/i;

export function desdeFecha(hoy=new Date(),dias=DIAS_SERVIDOR){
 const d=new Date(hoy);d.setDate(d.getDate()-dias);
 return new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Madrid",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
}

// Fila del servidor → carga con el mismo formato que las del panel.
export function cargaDesdeServidor(row,ajuste=null){
 if(!row||!LP.test(String(row.codigo||""))||!HASH.test(String(row.documento_hash||"")))return null;
 if(!Array.isArray(row.productos)||!row.productos.length)return null;
 const products=row.productos.map(p=>({sku:String(p?.sku||""),location:String(p?.location||""),
  description:String(p?.description||""),qty:Number(p?.qty),unit:String(p?.unit||"")}));
 const destino=String(ajuste?.destino||"").trim();
 const fecha=/^\d{4}-\d{2}-\d{2}$/.test(String(row.fecha||""))?row.fecha:"";
 if(!fecha)return null;
 return {id:row.codigo,pdfHash:String(row.documento_hash).toLowerCase(),date:fecha,
  route:String(ajuste?.ruta||row.ruta||""),plate:String(row.matricula||""),driver:String(row.repartidor||""),
  ...(destino?{destination:destino}:{}),
  products,verified:true,origen:"servidor"};
}

// Une las cargas del móvil con las del servidor:
// - Carga solo en el móvil → la del móvil.
// - Carga solo en el servidor → la del servidor.
// - En los dos con la misma hoja (mismo PDF y misma lista) → la del móvil (no cambia nada).
// - En los dos pero distinta → la del servidor, para que todos los móviles verifiquen la misma lista.
export function combinarCargas(locales,servidor){
 const porId=new Map((servidor||[]).filter(Boolean).map(c=>[c.id,c]));
 const out=[];
 for(const local of locales||[]){
  const srv=porId.get(local.id);
  if(!srv){out.push(local);continue;}
  porId.delete(local.id);
  let igual=false;
  try{igual=sourceSignature({...local,pdfHash:String(local.pdfHash||"").toLowerCase()})===sourceSignature(srv);}catch{}
  // La hoja del servidor no trae acompañante ni observaciones: se conservan las del panel de este móvil.
  out.push(igual?local:{...srv,destination:srv.destination||local.destination,truck:local.truck,
   driver:local.driver||srv.driver,companion:local.companion,observations:local.observations});
 }
 return out.concat([...porId.values()]);
}

export function crearLectorServidor({client,almacen="COR_01_COR",ahora=()=>new Date()}){
 return async function leer(){
  const desde=desdeFecha(ahora());
  const [cargas,ajustes,p3]=await Promise.all([
   client.from("kontrola_cargas").select("codigo,fecha,ruta,matricula,repartidor,productos,documento_hash,estado,archivado")
    .eq("almacen",almacen).gte("fecha",desde).limit(1000),
   client.from("visura_p3_ajustes").select("codigo,destino,ruta").eq("almacen",almacen).limit(2000),
   // Desde 0.3.94 el panel guarda aquí el destino operativo (CORUÑA/FERROL) de lo que publica.
   client.from("visura_p3_cargas").select("codigo,ruta").eq("almacen",almacen).in("ruta",["CORUÑA","FERROL"]).limit(2000)
  ]);
  if(cargas.error)throw cargas.error;
  const aj=new Map((p3.error?[]:p3.data||[]).map(f=>[f.codigo,{destino:f.ruta}]));
  // El ajuste manual del panel manda sobre lo guardado al publicar.
  for(const a of ajustes.error?[]:ajustes.data||[])aj.set(a.codigo,{...aj.get(a.codigo),...a,destino:a.destino||aj.get(a.codigo)?.destino||""});
  return (cargas.data||[]).filter(r=>!r.archivado&&r.estado!=="descartada")
   .map(r=>cargaDesdeServidor(r,aj.get(r.codigo))).filter(Boolean);
 };
}
