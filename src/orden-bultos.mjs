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
