// Nombres cortos de los repartidores para las hojas de frío (lista dada por Jose el 15/12/2026).
// Si un repartidor no está en la lista, se imprime su nombre completo como hasta ahora.
// Cada entrada: nombre corto y las formas en que puede venir escrito en el PDF.
const APODOS=[
 ["JUAN",["Juan Antonio López Souto"]],
 ["ARIEL",["Ariel Sebastián Pose Petrella"]],
 ["JAYRO",["Jairo Manso Campillo","Jayro Manso Campillo"]],
 ["RAÚL",["Raúl Fernández Barbeito"]],
 ["LEO",["Leonardo Germán Gisca Fernández","Leonardo Germán Gistra Fernández","Leonardo Germán Dijkstra Fernández"]],
 ["SERGIO",["Sergio Sánchez Naveira"]],
 ["MANOLIÑO",["Manuel Sánchez Agilda"]],
 ["JAIME ROJO",["Jaime Rojo Martínez"]],
 ["ICO",["José Francisco Quiroga Corral"]],
 ["JORGE",["Jorge do Pico Medín","Jorge Dopico Medín"]],
 ["RICO",["José Antonio Rico Suárez"]],
 ["FABIÁN",["José Fabián Muñoz Míguez"]],
 ["GERMÁN",["Germán Alonso Cabrera"]],
 ["PONTE",["José Manuel Pastoriza","José Manuel Ponte Pastoriza"]],
 ["SANTI",["Santiago José Otero López"]],
];
// Mayúsculas, sin tildes, sin código de ruta delante (DC2, DF12, FC126...) y sin signos.
export function normalizarNombre(valor){
 return String(valor||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toUpperCase()
  .replace(/[^A-ZÑ0-9 ]+/g," ").replace(/\s+/g," ").trim()
  .replace(/^(?:[A-Z]{1,3}\d{1,4} )+/,"");
}
// Clave sin espacios: así "DOPICO" y "DO PICO" son lo mismo.
const CLAVES=APODOS.flatMap(([apodo,formas])=>formas.map(f=>({clave:normalizarNombre(f).replace(/ /g,""),apodo})));
function distancia(a,b){
 const d=Array.from({length:b.length+1},(_,j)=>j);
 for(let i=1;i<=a.length;i++){let prev=d[0];d[0]=i;for(let j=1;j<=b.length;j++){const t=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=t;}}
 return d[b.length];
}
// Devuelve el nombre corto en MAYÚSCULAS; si no está en la lista, el nombre tal cual pero en MAYÚSCULAS.
export function apodoRepartidor(nombre){
 const original=String(nombre||"").trim();
 const junto=normalizarNombre(original).replace(/ /g,"");
 if(!junto)return original.toUpperCase();
 // 1) Empieza exactamente por un nombre de la lista (admite un apellido extra al final).
 let hit=CLAVES.find(c=>junto.startsWith(c.clave));
 // 2) Si no, tolera hasta 2 letras distintas (errores de escritura en el PDF), sin ambigüedad.
 if(!hit){
  const cand=CLAVES.filter(c=>{for(let L=c.clave.length-2;L<=c.clave.length+2;L++){if(L>0&&L<=junto.length&&distancia(junto.slice(0,L),c.clave)<=2&&(L===junto.length||c.clave.length>=12))return true;}return false;});
  const apodos=[...new Set(cand.map(c=>c.apodo))];
  if(apodos.length===1)hit=cand[0];
 }
 return hit?hit.apodo:original.toUpperCase();
}
// Para textos con varias personas («A; B», «A, B» o «A / B»): nombre corto de cada una.
export function apodosEquipo(valor){
 const partes=String(valor||"").split(/\s*[;,\/]\s*/).map(x=>x.trim()).filter(Boolean);
 return partes.map(apodoRepartidor).join(" / ");
}
