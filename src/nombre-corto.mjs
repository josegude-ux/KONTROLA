// VISURA PREPARA · Nombre corto de los artículos en la revisión de cargas (pedido por Jose el 30/12/2026).
// Solo cambia lo que se VE: la descripción original sigue guardada, y es la que va a la ficha, los correos y los registros.
//  · Vidrio retornable: «KAS LIMON VIDRIO RET 20CL CAJA 24U» → «KAS LIMON RETORNABLE 20CL».
//  · Barril y BIB: «... BARRIL RET 30L 1U» → «... BARRIL 30L».
//  · NR, PET y lata CONSERVAN las unidades («PET 1,5L 6U» / «PET 1,5L 12U»): el mismo artículo existe en cajas distintas.
//  · Vino, destilados y todo lo que no siga este patrón: sin cambios.
const PATRON=/^(.+?) (VIDRIO RET|VIDRIO NR|BARRIL RET|BARRIL|BIB|PET|LATA SLEEK|LATA S\.|LATA) (\d+(?:[.,]\d+)?) ?(CL|L)(?: (?:(\d+)X(\d+) )?(?:(?:PACK\/CAJA|CAJA|PACK) )?(\d+)U)?$/;
const ENVASE={"VIDRIO RET":"RETORNABLE","VIDRIO NR":"NR","BARRIL RET":"BARRIL"};
const SIN_UNIDADES=new Set(["VIDRIO RET","BARRIL RET","BARRIL","BIB"]);
// Marca que el ERP imprime dentro del nombre en algunas líneas: nunca se oculta, pasa al final.
const MARCA="**?**";
export function nombreCorto(descripcion){
 const original=String(descripcion??"");
 const marcada=original.includes(MARCA);
 const limpia=original.split(MARCA).join(" ").replace(/\s+/g," ").trim();
 const m=limpia.match(PATRON);
 if(!m)return original;
 const [,nombre,envase,medida,unidad,grupos,porGrupo,unidades]=m;
 let caja="";
 if(!SIN_UNIDADES.has(envase)&&unidades)caja=Number(grupos)>1?" "+grupos+"X"+porGrupo:" "+unidades+"U";
 return nombre+" "+(ENVASE[envase]||envase)+" "+medida+unidad+caja+(marcada?" "+MARCA:"");
}
// Nombres de una carga: si dos artículos distintos quedasen iguales, esos conservan el nombre completo.
export function nombresCarga(products){
 const lista=Array.isArray(products)?products:[];
 const clave=p=>nombreCorto(p?.description).split(MARCA).join("").trim();
 const codigos=new Map();
 for(const p of lista){
  const k=clave(p);
  if(!codigos.has(k))codigos.set(k,new Set());
  codigos.get(k).add(String(p?.sku||p?.description||""));
 }
 return lista.map(p=>codigos.get(clave(p)).size>1?String(p?.description??""):nombreCorto(p?.description));
}
