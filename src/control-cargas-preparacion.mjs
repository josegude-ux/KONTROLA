import {ordenPorBultos} from "./orden-bultos.mjs";
// VISURA PREPARA · Control de Cargas: estado de preparación (panel de hojas de carga)
// y filtro de las cargas del día. Funciones puras; la consulta a Supabase la hace app.mjs.

// Mismo «día de trabajo» que el botón «Hoy» del panel de hojas de carga:
// el siguiente día laborable (las cargas se preparan la víspera).
// El turno trabaja de noche: el día no cambia a medianoche sino a las 12:00 del mediodía
// (hasta esa hora se siguen viendo las cargas que se estaban revisando).
export const HORA_CAMBIO_DIA=12;
export function diaDeTrabajo(ahora=new Date()){
 const d=new Date(new Date(ahora).getTime()-HORA_CAMBIO_DIA*3600000);
 do{d.setDate(d.getDate()+1);}while(d.getDay()===0||d.getDay()===6);
 return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
// Fecha de hoy en España (aaaa-mm-dd), sin el cambio de las 12:00: son las cargas que
// salieron a repartir hoy y cuyos camiones vuelven hoy (Vuelta de reparto / incidencias).
export function fechaHoy(ahora=new Date()){
 return new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Madrid",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(ahora));
}
// Fecha de carga de la hoja (dd/mm/aa, dd/mm/aaaa o aaaa-mm-dd) en formato aaaa-mm-dd.
export function diaDeCarga(load){
 const s=String(load?.date||load?.fecha||"").trim();
 const m=s.match(/^(\d{2})\/(\d{2})\/(\d{2}|\d{4})$/);
 if(m)return (m[3].length===2?"20":"")+m[3]+"-"+m[2]+"-"+m[1];
 return /^\d{4}-\d{2}-\d{2}$/.test(s)?s:"";
}
export function esDelDia(load,dia){return diaDeCarga(load)===dia;}
// Último día trabajado (Jose, 24/12): la fecha de carga más reciente con alguna carga empezada, controlada o
// revisada. No mira el reloj ni el calendario: vale pasada la medianoche, después de las 12:00, en fin de
// semana y en festivo. Si no se ha trabajado ninguna, la última fecha con cargas hasta el día de trabajo.
// Devuelve {dias:[{dia,codigos}] (el más reciente primero), elegido}.
export function diasDeCargas(loads,trabajada,hoy=diaDeTrabajo()){
 const m=new Map(),hechos=new Set();
 for(const l of loads){
  const dia=diaDeCarga(l);if(!dia)continue;
  if(!m.has(dia))m.set(dia,[]);m.get(dia).push(l.id);
  if(trabajada(l))hechos.add(dia);
 }
 const dias=[...m].map(([dia,codigos])=>({dia,codigos})).sort((a,b)=>b.dia.localeCompare(a.dia));
 return {dias,elegido:(dias.find(d=>hechos.has(d.dia))||dias.find(d=>d.dia<=hoy)||dias[0])?.dia||""};
}

const ORDEN={sin_iniciar:0,en_preparacion:1,finalizada:2};
// Fila compartida de la carga: la de su misma huella de PDF; si no hay, la más avanzada.
export function filaPreparacion(filas,load){
 const propias=(filas||[]).filter(f=>f&&f.codigo===load?.id);
 const hash=load?.pdfHash||load?.pdf_hash;
 const exacta=hash&&propias.find(f=>f.pdf_hash===hash);
 if(exacta)return exacta;
 return propias.sort((a,b)=>(ORDEN[b.estado]??0)-(ORDEN[a.estado]??0))[0]||null;
}
// Estado que se ve en la tarjeta. La verificación física manda; si aún no ha empezado,
// una carga asignada a un operario en el panel sale como «Iniciada».
export function estadoTarjeta(estadoVerificacion,fila){
 if(estadoVerificacion!=="pendiente")return estadoVerificacion;
 if(fila?.estado==="en_preparacion")return "iniciada";
 if(fila?.estado==="finalizada")return "controlada";
 return "pendiente";
}

// Orden de la lista: primero las iniciadas (para seguir su control), luego las que se están
// verificando, las pendientes y al final las ya controladas o finalizadas. Dentro de cada
// grupo, de más a menos bultos (igual que el listado de reparto impreso).
const PRIORIDAD={"iniciada":0,"en-proceso":1,"pendiente":2,"controlada":3,"finalizada":4};
export function ordenarPorEstado(cargas,estadoDe){
 return cargas.map((load,i)=>({load,i,p:PRIORIDAD[estadoDe(load)]??2}))
  .sort((a,b)=>a.p-b.p||ordenPorBultos(a.load,b.load)||a.i-b.i).map(x=>x.load);
}
