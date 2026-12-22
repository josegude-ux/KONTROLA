// VISURA 200 · Ruta operativa definida por VISURA, nunca por la etiqueta Ruta del PDF.
// Funciones puras de presentación: no escriben ni modifican cargas locales o compartidas.
const canonical=s=>String(s??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
export function operatingP3Route(row){
 const explicit=canonical(row?.destination||row?.destino);
 if(explicit==='CORUNA')return 'CORUÑA';
 if(explicit==='FERROL')return 'FERROL';
 const truck=canonical(row?.truck||row?.camion||row?.camión);
 if(/^CR[A-Z0-9]/.test(truck))return 'CORUÑA';
 if(/^FR[A-Z0-9]/.test(truck))return 'FERROL';
 // No inferir el destino desde row.route / row.ruta (texto potencial del PDF).
 // 16/12/2026: por decisión de Jose, sin destino indicado la carga va a CORUÑA por defecto.
 return 'CORUÑA';
}
export function matchesOperatingP3Route(row,selected){
 if(!selected)return true;
 const route=operatingP3Route(row);
 return selected==='SIN_ASIGNAR'?!route:route===selected;
}
export function normalizeP3Remote(row){
 return {...row,date:row.date||row.fecha_carga||row.fecha||"",
  operator:row.operator||row.operario_nombre||"",route:row.route||row.ruta||"",
  plate:row.plate||row.matricula||""};
}
export function normalizedP3Date(value){
 const s=String(value||"").trim(),m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
 return m?m[3]+"-"+m[2]+"-"+m[1]:/^\d{4}-\d{2}-\d{2}$/.test(s)?s:"";
}
export function remoteP3Filtered(rows,f){
 return rows.map(normalizeP3Remote).filter(r=>(!f.day||normalizedP3Date(r.date)===f.day)&&
  ["operator","plate"].every(k=>!f[k]||r[k]===f[k])&&matchesOperatingP3Route(r,f.route));
}
export function countRemoteUndated(rows){
 return rows.filter(r=>!normalizedP3Date(normalizeP3Remote(r).date)).length;
}
// «Buscar carga»: LP, destino, ruta, matrícula u observaciones; sin distinguir mayúsculas ni tildes.
export function coincideBusquedaCarga(row,texto){
 const term=canonical(texto);
 return !term||[row?.id||row?.codigo,operatingP3Route(row),row?.route||row?.ruta,row?.plate||row?.matricula,row?.observations||row?.observaciones]
  .some(v=>canonical(v).includes(term));
}
