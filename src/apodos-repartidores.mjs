// Nombres cortos de los repartidores para las hojas de frío (lista dada por Jose el 15/12/2026).
// Si un repartidor no está en la lista, se imprime su nombre completo como hasta ahora.
const APODOS=[
 ["Juan Antonio López Souto","Juan"],
 ["Ariel Sebastián Pose Petrella","Ariel"],
 ["Jairo Manso Campillo","Jairo"],
 ["Raúl Fernández Barbeito","Raúl"],
 ["Leonardo Germán Gisca Fernández","Leo"],
 ["Sergio Sánchez Naveira","Sergio"],
 ["Manuel Sánchez Agilda","Manoliño"],
 ["Jaime Rojo Martínez","Jaime Rojo"],
 ["José Francisco Quiroga Corral","Ico"],
 ["Jorge do Pico Medín","Jorge"],
 ["José Antonio Rico Suárez","Rico"],
 ["José Fabián Muñoz Míguez","Fabián"],
 ["Germán Alonso Cabrera","Germán"],
 ["José Manuel Pastoriza","Ponte"],
];
// Mayúsculas, sin tildes, sin código de ruta delante (DC2, DF12, FC126...) y sin signos.
export function normalizarNombre(valor){
 return String(valor||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toUpperCase()
  .replace(/[^A-ZÑ0-9 ]+/g," ").replace(/\s+/g," ").trim()
  .replace(/^(?:[A-Z]{1,3}\d{1,4} )+/,"");
}
const CLAVES=APODOS.map(([completo,apodo])=>({tokens:normalizarNombre(completo).split(" "),apodo}));
export function apodoRepartidor(nombre){
 const original=String(nombre||"").trim();
 const tokens=normalizarNombre(original).split(" ").filter(Boolean);
 if(!tokens.length)return original;
 // Coincide si el nombre empieza por el nombre completo de la lista (admite un apellido extra al final).
 const hit=CLAVES.find(c=>c.tokens.length<=tokens.length&&c.tokens.every((t,i)=>tokens[i]===t));
 return hit?hit.apodo:original;
}
