// Cabecera de la hoja de carga leída del PDF publicado en el servidor:
// camión (y con él el destino Coruña/Ferrol), repartidor, acompañante y observaciones.
// Así Control de Cargas la obtiene en cualquier móvil sin depender del panel.
import {leerObservacionesCabecera} from "./core.mjs";
import {cabeceraPorCliente,esHojaPorCliente} from "./hoja-por-cliente.mjs";
import {operatingP3Route} from "./prueba3-filtros.mjs";
import {PDF_BUCKET as BUCKET} from "./config.mjs";

const LP=/^LP\d{2}-\d{4,6}$/;

export function cabeceraDesdePaginas(pages,codigo){
 const text=(pages||[]).flatMap(p=>(p.items||[]).map(i=>String(i.text||""))).join(" ").replace(/\s+/g," ");
 // Seguridad: el PDF tiene que ser de esa carga.
 if(!LP.test(String(codigo||""))||!text.includes(codigo))return null;
 const truck=text.match(/Cami[oó]n\s*:\s*([A-Z0-9]+)/i)?.[1]?.toUpperCase()||"";
 const driverRaw=esHojaPorCliente(pages)?cabeceraPorCliente(pages).repartidor:text.match(/Repartidor\s*:\s*(.{1,130}?)(?=N[º°o.]?\s*copias|N[º°o.]?\s*visitas|Peso\s*carga|Almac[eé]n|$)/i)?.[1]?.trim()||"";
 const crew=driverRaw.split(/[;,]/).map(v=>v.replace(/^\s*[A-Z]{1,3}\d{2,4}\s+/,"").trim()).filter(Boolean);
 return {codigo,camion:truck,destino:operatingP3Route({truck}),repartidor:(crew[0]||"").slice(0,200),
  acompanante:crew.slice(1).join(" / ").slice(0,200),observaciones:String(leerObservacionesCabecera(pages)||"").slice(0,1000)};
}

const DIAS=2;

// Lee del servidor la cabecera de las cargas que aún no la tienen compartida y la sube
// (visura_p3_cabeceras), para que todos los móviles la vean. Guarda lo leído en el móvil.
export function crearCompletadorCabeceras({client,almacen="COR_01_COR",storage=globalThis.localStorage,leerPaginas,max=80}){
 const clave="visura_cabeceras_pdf_"+almacen;
 let cache={};
 try{cache=JSON.parse(storage?.getItem(clave)||"{}")||{};}catch{cache={};}
 const guardar=()=>{try{
  // Solo lo reciente: no crece sin límite.
  const ids=Object.keys(cache);if(ids.length>600)for(const id of ids.slice(0,ids.length-600))delete cache[id];
  storage?.setItem(clave,JSON.stringify(cache));}catch{}};
 let enCurso=false;
 async function completar(pendientes,{hoy=new Date()}={}){
  if(enCurso||!client||!leerPaginas)return false;
  const limite=new Date(hoy);limite.setDate(limite.getDate()-DIAS);
  const desde=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Madrid",year:"numeric",month:"2-digit",day:"2-digit"}).format(limite);
  const cola=(pendientes||[]).filter(f=>f&&LP.test(f.codigo)&&f.documento_ruta&&String(f.fecha||"")>=desde&&!cache[f.codigo]?.subida)
   .sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha))).slice(0,max);
  if(!cola.length)return false;
  enCurso=true;let cambios=false;
  try{
   for(const f of cola){
    if(cache[f.codigo]?.leida)continue;
    try{
     const {data,error}=await client.storage.from(BUCKET).download(f.documento_ruta);
     if(error)throw error;
     const cab=cabeceraDesdePaginas(await leerPaginas(new File([data],f.codigo+".pdf",{type:"application/pdf"})),f.codigo);
     if(cab){cache[f.codigo]={...cab,leida:true};cambios=true;guardar();}
    }catch{}
   }
   const filas=cola.map(f=>cache[f.codigo]).filter(c=>c?.leida&&!c.subida);
   for(let i=0;i<filas.length;i+=200){
    const lote=filas.slice(i,i+200);
    const {error}=await client.rpc("visura_p3_guardar_cabeceras",{p_almacen:almacen,p_filas:lote.map(({codigo,repartidor,acompanante,observaciones,destino})=>({codigo,repartidor,acompanante,observaciones,destino}))});
    if(!error){for(const c of lote)c.subida=true;guardar();}
   }
  }finally{enCurso=false;}
  return cambios;
 }
 return {completar,leida:codigo=>cache[codigo]?.leida?cache[codigo]:null};
}
