// VISURA 200: filtros de presentación de PRUEBA_3, sin modificar datos ni autorización.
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
  ["operator","route","plate"].every(k=>!f[k]||r[k]===f[k]));
}
export function countRemoteUndated(rows){
 return rows.filter(r=>!normalizedP3Date(normalizeP3Remote(r).date)).length;
}
