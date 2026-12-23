// Orden de impresión de cargas y matrículas: de más a menos bultos (total de bultos de la carga,
// no número de referencias). Las cargas sin total de bultos van al final.
export function bultosDe(r){
 const v=r&&(typeof r.declaredTotal==='number'&&Number.isFinite(r.declaredTotal)?r.declaredTotal:r.actualTotal);
 return typeof v==='number'&&Number.isFinite(v)?v:null;
}
export function ordenPorBultos(a,b){
 const ba=bultosDe(a),bb=bultosDe(b);
 return (bb??-Infinity)-(ba??-Infinity)||String(a?.id??'').localeCompare(String(b?.id??''));
}
// Hojas de frío del día: ordenadas por número de carga de menor a mayor (pedido por Jose el 21/12/2026).
// Comparación numérica: LP26-9999 va antes que LP26-10000.
export function ordenPorNumeroCarga(a,b){
 return String(a?.id??'').localeCompare(String(b?.id??''),'es',{numeric:true});
}

// Suma las líneas de una o varias cargas por artículo (código y unidad), por orden alfabético de descripción.
export function sumarPorArticulo(lineas){
 const suma=new Map();
 for(const p of Array.isArray(lineas)?lineas:[]){
  if(typeof p?.qty!=='number'||!Number.isFinite(p.qty)||p.qty<=0)continue;
  const sku=String(p.sku??'').trim(),description=String(p.description??'').trim()||sku||'PRODUCTO SIN DESCRIPCIÓN';
  const unit=String(p.unit??'').trim().toUpperCase(),clave=(sku||description).toUpperCase()+'|'+unit;
  const fila=suma.get(clave);
  if(!fila)suma.set(clave,{sku,description,unit,qty:p.qty});
  else{fila.qty+=p.qty;if(description.length<fila.description.length)fila.description=description;}
 }
 return [...suma.values()].sort((a,b)=>a.description.localeCompare(b.description,'es'));
}
