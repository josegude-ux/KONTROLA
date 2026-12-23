// Nombres y agrupación de los pasillos en el listado de preparación (dictados por Jose el 23/12/2026).
// Los pasillos que no nombró salen en su propia línea con su letra: nunca se pierde mercancía en el papel.
export const GRUPOS=[
 {nombre:"RETORNABLE",pasillos:["A","B","C"]},
 {nombre:"NR",pasillos:["E"]},
 {nombre:"AGUA NO RETORNABLE",pasillos:["F"]},
 {nombre:"REFRESCO NO RETORNABLE",pasillos:["G","H"]},
 {nombre:"VINO",pasillos:["I","J"]},
 {nombre:"DESTILADOS",pasillos:["K"]},
 {nombre:"BARRILES",pasillos:["T"]},
 {nombre:"LECHE",pasillos:["L"]},
];
const AL_FINAL=["FRÍO","SIN UBICACIÓN"];
// Recibe {pasillo:{formato:cantidad}} y devuelve las filas con cantidad, cada formato por separado.
export function agruparPasillos(pasillos){
 const filas=[],vistos=new Set();
 const anadir=(nombre,claves)=>{
  const unidades={},usados=[];
  for(const clave of claves){
   vistos.add(clave);
   const conCantidad=Object.entries(pasillos[clave]||{}).filter(([,n])=>n>0);
   if(conCantidad.length)usados.push(clave);
   for(const [formato,n] of conCantidad)unidades[formato]=(unidades[formato]||0)+n;
  }
  if(usados.length)filas.push({nombre,pasillos:usados,unidades});
 };
 for(const g of GRUPOS)anadir(g.nombre,g.pasillos);
 const resto=Object.keys(pasillos).filter(k=>!vistos.has(k)&&!AL_FINAL.includes(k)).sort((a,b)=>a.localeCompare(b,"es"));
 for(const k of resto)anadir("PASILLO "+k,[k]);
 for(const k of AL_FINAL)anadir(k,[k]);
 return filas;
}
// Cajas y botellas primero; el resto de formatos, por orden alfabético.
const ORDEN=["CAJA","BOTELLA","BARRIL"];
export function ordenFormatos(a,b){
 const rango=k=>{const i=ORDEN.indexOf(k);return i<0?ORDEN.length:i;};
 return rango(a)-rango(b)||a.localeCompare(b,"es");
}
