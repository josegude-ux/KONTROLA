// VISURA 200: destino operativo de PRUEBA_3, nunca almacén de origen.
export const P3_UNKNOWN_ROUTE="SIN_RUTA_IDENTIFICADA";
export const P3_ROUTE_OPTIONS=Object.freeze(["CORUÑA","FERROL",P3_UNKNOWN_ROUTE]);
export const p3SearchText=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleUpperCase("es-ES").trim();
export function canonicalP3Destination(value){
 const v=p3SearchText(value);
 return /^(A |LA )?CORUNA$/.test(v)?"CORUÑA":v==="FERROL"?"FERROL":"";
}
function uniqueDestination(values){
 const distinct=[...new Set(values.filter(Boolean))];
 return distinct.length===1?distinct[0]:distinct.length>1?P3_UNKNOWN_ROUTE:"";
}
function truckDestination(value){
 const code=String(value??"").trim().toUpperCase();
 return /^FR[A-Z0-9]+$/.test(code)?"FERROL":/^CR[A-Z0-9]+$/.test(code)?"CORUÑA":"";
}
function filenameDestination(name,id){
 const m=/^([CF])(\d{4,6})\.pdf$/i.exec(String(name??"").split(/[\\/]/).pop().trim());
 const lp=/^LP\d{2}-(\d{4,6})$/i.exec(String(id??"").trim());
 return m&&lp&&m[2]===lp[1]?(m[1].toUpperCase()==="F"?"FERROL":"CORUÑA"):"";
}
export function p3Destination(row={},pdfEvidence=""){
 // Existing explicit assignments, including legacy ones, always win.
 const stored=canonicalP3Destination(row.destination)||canonicalP3Destination(row.deliveryDestination)||canonicalP3Destination(row.destino);
 if(stored)return stored;
 if(row.destinationManual===true)return P3_UNKNOWN_ROUTE;
 const historical=canonicalP3Destination(row.route)||canonicalP3Destination(row.ruta);
 if(historical)return historical;
 const id=row.id||row.codigo;
 return uniqueDestination([truckDestination(row.truck),filenameDestination(row.source,id),
  filenameDestination(row.fileName,id),pdfEvidence])||P3_UNKNOWN_ROUTE;
}
export function p3RouteLabel(value){
 return value==="CORUÑA"?"Coruña":value==="FERROL"?"Ferrol":"Sin ruta identificada";
}
export function p3PdfDestination(text,row={},fileName=""){
 // No inference from product names, addresses, warehouse codes or unrelated PDF versions.
 const id=String(row.id||row.codigo||"").toUpperCase();
 const found=[...String(text).matchAll(/\bLP\s*(\d{2})\s*[-–]\s*(\d{4,6})\b/gi)].map(m=>"LP"+m[1]+"-"+m[2]);
 if(found.some(lp=>lp!==id)||(!found.includes(id)&&!filenameDestination(fileName,id)))return "";
 const values=[];
 for(const m of String(text).matchAll(/\bCami[oó]n\s*:\s*([A-Z0-9]+)/gi))values.push(truckDestination(m[1]));
 for(const m of String(text).matchAll(/\b(?:Destino|Ruta)\s*:\s*((?:A |La )?Coru[nñ]a|Ferrol)(?=\s|$|[;,])/gi))values.push(canonicalP3Destination(m[1]));
 values.push(filenameDestination(fileName,id));
 return uniqueDestination(values);
}
export function normalizeP3Remote(row){
 return {...row,date:row.date||row.fecha_carga||row.fecha||"",
  operator:row.operator||row.operario_nombre||"",route:row.route||row.ruta||"",
  plate:row.plate||row.matricula||""};
}
export function normalizedP3Date(value){
 const s=String(value||"").trim(),m=/^(\d{2})\/(\d{2})\/(\d{2}|\d{4})$/.exec(s);
 return m?(m[3].length===2?"20":"")+m[3]+"-"+m[2]+"-"+m[1]:/^\d{4}-\d{2}-\d{2}$/.test(s)?s:"";
}
export function remoteP3Filtered(rows,f){
 return rows.map(normalizeP3Remote).filter(r=>(!f.day||normalizedP3Date(r.date)===f.day)&&
  ["operator","plate"].every(k=>!f[k]||r[k]===f[k])&&
  (!f.route||p3Destination(r)===f.route));
}
export function countRemoteUndated(rows){
 return rows.filter(r=>!normalizedP3Date(normalizeP3Remote(r).date)).length;
}
