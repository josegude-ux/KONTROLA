// «Hoja de carga agrupado por cliente» en el panel de cargas (pedido por Jose el 22/12/2026).
// Es una carga como las demás, pero el PDF trae unas páginas por cliente en vez de una lista única.
// Se guarda como UNA carga: cada referencia suma lo de todos los clientes. Al imprimir salen las
// hojas de cada cliente. Las devoluciones (cantidades negativas) no cuentan, como en los informes.
import {extraerHojas} from "./informe-lacteos.mjs";

const limpiar=t=>String(t??"").replace(/\s+/g," ").trim();
const redondear=n=>Math.round(n*1000)/1000;
const RE_REPARTIDOR=/^\s*Repartidor:\s*(\S.*)$/i;
const RE_UBICACION=/\b([A-Z]\d{2,3}\s*-\s*P?\d{1,3}|ZFRIO)\b/i;
const UNIDADES={BOTELLAS:"BOTELLA",PAQUETES:"PAQUETE",CAJAS:"CAJA",PACKS:"PACK",BOLSAS:"BOLSA",BARRILES:"BARRIL",PALETS:"PALET",KGS:"KG",KILO:"KG",KILOS:"KG",KILOGRAMO:"KG",KILOGRAMOS:"KG"};
const textos=page=>(page?.items||[]).filter(i=>limpiar(i?.text));

export function esHojaPorCliente(pages){
 return (pages||[]).some(p=>textos(p).some(i=>/^Hoja de carga agrupado por cliente$/i.test(limpiar(i.text))));
}

// Cabecera común de la carga. El nombre del cliente va pegado debajo del repartidor: por eso se lee
// texto a texto y no con todo el PDF seguido.
export function cabeceraPorCliente(pages){
 const items=(pages||[]).flatMap(textos);
 const buscar=re=>{for(const i of items){const m=limpiar(i.text).match(re);if(m)return m[1].trim();}return "";};
 const camion=buscar(/^Cami[oó]n:\s*(\S.*)$/i);
 return {repartidor:buscar(RE_REPARTIDOR),camion,truck:(camion.match(/^[A-Z0-9]+/i)?.[0]||"").toUpperCase(),
  matricula:buscar(/Matr[ií]cula\s*:\s*([A-Z0-9-]{5,12})/i)||camion.match(/^CR(\d{4}[A-Z]{3})/i)?.[1]||""};
}

// Devuelve la carga con el mismo formato que parseDocumentPages.
export function leerHojaPorCliente(pages,fileName="Documento.pdf"){
 const hojas=extraerHojas(pages,fileName);
 if(!hojas.length)throw Error("No se reconocen los clientes de la hoja de carga.");
 if(hojas.length>1)throw Error("El PDF trae varias cargas o la misma impresa varias veces; sube un PDF por carga.");
 const [hoja]=hojas,cab=cabeceraPorCliente(pages);
 // Esta hoja no dice el almacén. En Ferrol una carga puede mezclar dos: no se puede separar.
 if(cab.truck.startsWith("FR"))throw Error("Es una carga de Ferrol y la hoja por cliente no indica de qué almacén sale la mercancía; sube la «Hoja de carga» normal.");
 const porClave=new Map();let devuelto=0;
 for(const l of hoja.lineas){
  if(l.q<0){devuelto+=l.q;continue;}
  const location=(l.l.match(RE_UBICACION)?.[0]||"").toUpperCase().replace(/\s+/g,""),u=l.u.replace(/[^A-ZÁÉÍÓÚÑ]/g,""),unit=UNIDADES[u]||u;
  const clave=[l.s,location,unit].join("|"),previo=porClave.get(clave);
  if(previo)previo.qty=redondear(previo.qty+l.q);
  else porClave.set(clave,{sku:l.s,location,qty:l.q,unit,description:l.d});
 }
 const products=[...porClave.values()].sort((a,b)=>a.location.localeCompare(b.location)||a.sku.localeCompare(b.sku));
 const warnings=[...hoja.problemas];
 if(!products.length&&!warnings.length)throw Error("La hoja solo lleva devoluciones: no hay nada que preparar.");
 // Cada cliente ya se ha comprobado contra su «TOTAL:» impreso (con devoluciones incluidas).
 const suma=redondear(products.reduce((t,p)=>t+p.qty,0));
 const huecos=cab.camion.match(/(?:^|[\s-])(\d{1,2})\s*G(?:\s*[-\/]?\s*(\d{1,2})\s*P?)?(?=\s|$|[-\/])/i);
 return {id:hoja.codigo,weight:hoja.pesoKg,refs:products.length,bultos:suma,visits:hoja.clientes.length,driver:cab.repartidor,plate:cab.matricula,
  palletsLarge:huecos?Number(huecos[1]):null,palletsSmall:huecos?.[2]!=null?Number(huecos[2]):null,palletsEuropean:null,palletsTotal:null,observations:null,
  date:hoja.fecha?hoja.fecha.split("-").reverse().join("/"):null,route:"",source:fileName,products,declaredTotal:suma,actualTotal:suma,devueltas:redondear(-devuelto),
  verified:warnings.length===0,warnings,warehouse:"COR_01_COR",warehouseKnown:true,mixedWarehouse:false,availableWarehouses:[],omittedWarehouse:null,omittedLines:null,
  pageNumbers:pages.map(p=>p.number),porCliente:true};
}

// ¿Es la misma carga en el otro formato? Misma fecha, camión y mercancía (las líneas a cero no cuentan).
export function mismaMercancia(a,b){
 const fecha=r=>String(r?.date||"").replace(/\/(\d{2})$/,"/20$1");
 const lista=r=>(r?.products||[]).filter(p=>Number(p.qty)>0).map(p=>[p.sku,p.location||"",p.unit||"",Number(p.qty)].join("|")).sort().join("\n");
 return !!lista(a)&&fecha(a)===fecha(b)&&(a?.plate||"")===(b?.plate||"")&&lista(a)===lista(b);
}

// Qué se imprime: las páginas con mercancía de cada cliente, cortadas justo después de su «TOTAL:».
// bottom=null → página entera (el cliente sigue en la siguiente). La página que solo trae firmas no sale.
export function recortesPorCliente(pages){
 const out=[];let cliente="",abierto=false;
 for(const page of pages||[]){
  const items=textos(page),rep=items.find(i=>RE_REPARTIDOR.test(i.text));
  if(rep){
   if(abierto)throw Error("No se localiza el total de "+cliente+": impresión cancelada");
   cliente=limpiar(items.filter(i=>i!==rep&&Math.abs(i.x-rep.x)<=6&&i.y>rep.y+1).sort((a,b)=>a.y-b.y)[0]?.text);abierto=true;
  }
  if(!abierto)continue;
  const total=items.find(i=>/^TOTAL:$/i.test(limpiar(i.text)));
  out.push({number:page.number,cliente,continua:!rep,bottom:total?total.y+14:null});
  if(total)abierto=false;
 }
 if(abierto||!out.length)throw Error("No se localiza el final de la mercancía"+(cliente?" de "+cliente:"")+": impresión cancelada");
 return out;
}
