// VISURA PREPARA · Asignar operarios dictando (0.3.120, pedido por Jose el 21/12/2026).
// El texto lo escribe el micrófono del teclado del móvil. Aquí solo se interpreta y se comprueba:
// nada se guarda hasta que el supervisor revisa la lista y pulsa «Asignar».
const plano=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
// Letras que suenan igual en español: el dictado escribe «Ribadas» por «Rivadas» o «Budino» por «Budiño».
export const sonido=s=>plano(s).replace(/[^a-z]/g,"").replace(/ch/g,"x").replace(/h/g,"").replace(/v/g,"b").replace(/ll/g,"y")
 .replace(/z/g,"s").replace(/c(?=[ei])/g,"s").replace(/qu(?=[ei])/g,"k").replace(/[cq]/g,"k").replace(/g(?=[ei])/g,"j").replace(/y/g,"i").replace(/(.)\1+/g,"$1");
const FAMILIAR={javi:"javier",francisco:"fran"};
function distancia(a,b){
 let fila=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const nueva=[i];for(let j=1;j<=b.length;j++)nueva[j]=Math.min(nueva[j-1]+1,fila[j]+1,fila[j-1]+(a[i-1]===b[j-1]?0:1));fila=nueva;}
 return fila[b.length];
}

// ---------- Números ----------
const UNIDADES={cero:0,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9};
const HASTA_29={diez:10,once:11,doce:12,trece:13,catorce:14,quince:15,dieciseis:16,diecisiete:17,dieciocho:18,diecinueve:19,veinte:20,
 veintiuno:21,veintidos:22,veintitres:23,veinticuatro:24,veinticinco:25,veintiseis:26,veintisiete:27,veintiocho:28,veintinueve:29};
const DECENAS={treinta:30,cuarenta:40,cincuenta:50,sesenta:60,setenta:70,ochenta:80,noventa:90};
const CIENTOS={cien:100,ciento:100,doscientos:200,trescientos:300,cuatrocientos:400,quinientos:500,seiscientos:600,setecientos:700,ochocientos:800,novecientos:900};
const tiene=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
// Lee un número menor de mil escrito con letras desde la palabra i. Devuelve [valor, siguiente] o null.
function menorDeMil(p,i){
 let n=0,j=i,hay=false;
 if(tiene(CIENTOS,p[j])){n=CIENTOS[p[j++]];hay=true;}
 if(tiene(HASTA_29,p[j]))return [n+HASTA_29[p[j]],j+1];
 if(tiene(DECENAS,p[j])){
  n+=DECENAS[p[j++]];
  if(p[j]==="y"&&tiene(UNIDADES,p[j+1])&&p[j+1]!=="cero")return [n+UNIDADES[p[j+1]],j+2];
  return [n,j];
 }
 if(tiene(UNIDADES,p[j])&&(!hay||p[j]!=="cero"))return [n+UNIDADES[p[j]],j+1];
 return hay?[n,j]:null;
}
function numeroEn(p,i){
 if(/^\d+$/.test(p[i])){
  if(p[i+1]==="mil"){const r=/^\d{1,3}$/.test(p[i+2]||"")?[Number(p[i+2]),i+3]:menorDeMil(p,i+2);return [String(Number(p[i])*1000+(r?r[0]:0)),r?r[1]:i+2];}
  return [p[i],i+1];
 }
 if(p[i]==="mil"){const r=menorDeMil(p,i+1);return [String(1000+(r?r[0]:0)),r?r[1]:i+1];}
 const a=menorDeMil(p,i);if(!a)return null;
 if(p[a[1]]==="mil"){const r=/^\d{1,3}$/.test(p[a[1]+1]||"")?[Number(p[a[1]+1]),a[1]+2]:menorDeMil(p,a[1]+1);return [String(a[0]*1000+(r?r[0]:0)),r?r[1]:a[1]+1];}
 return [String(a[0]),a[1]];
}

// ---------- Nombres ----------
const RELLENO=new Set(("a al la las el los lo le les un una unos de del en y e o que se es para por con su sus carga cargas hoja hojas numero num lp ele pe "+
 "asigna asignar asignale asignada asignado asignamos pon poner ponle ponme dale dar darle lleva llevar llevara prepara preparar preparara hace hacer hara va coge cogera empieza "+
 "hizo hicieron hecho hecha hechas hechos hacerla ha han he preparo preparado preparada preparadas termino terminado terminada terminadas acabo acabado acabada cerro cerrada no sin hay mas nada esta estan estaba resto momento todo todas "+
 "operario operaria preparador luego despues ahora tambien otra otro siguiente entonces vale bueno pues eh guion guión").split(" ").map(plano));
function parecidos(palabra,operarios){
 const s=sonido(tiene(FAMILIAR,palabra)?FAMILIAR[palabra]:palabra);if(!s)return {exactos:[],casi:[]};
 const exactos=[],casi=[];
 for(const o of operarios){
  const partes=plano(o.nombre).split(/[^a-z]+/).filter(x=>x.length>2).map(sonido);
  if(partes.includes(s))exactos.push(o.id);
  else if(s.length>=5&&partes.some(x=>x.length>=5&&distancia(x,s)<=(Math.min(x.length,s.length)>=7?2:1)))casi.push(o.id);
 }
 return {exactos,casi};
}
// ¿Habla de cargas ya hechas («la hizo Javier») o de las que empiezan ahora?
export const hablaDeHechas=t=>/\b(hizo|hicieron|hech[oa]s?|preparo|preparad[oa]s?|termin(o|ad[oa]s?)|acab(o|ad[oa]s?))\b/.test(plano(t).replace(/\bsin hacer\b/g," "));
// Una o varias palabras seguidas de nombre → operario. seguro=false obliga a confirmarlo a mano.
function leerNombre(palabras,operarios){
 const listas=palabras.map(p=>parecidos(p,operarios));
 const cruce=k=>{const ids=listas.map(k).filter(l=>l.length);return ids.length?ids.reduce((a,b)=>a.filter(x=>b.includes(x))):[];};
 const exactos=cruce(l=>l.exactos),todos=listas.every(l=>l.exactos.length);
 const opciones=[...new Set(listas.flatMap(l=>[...l.exactos,...l.casi]))];
 if(exactos.length===1&&(todos||listas.length===1||!listas.at(-1).exactos.length))return {operario:exactos[0],seguro:todos,opciones};
 // «Diego Budiño», «Javier Eiroa», «Manolo Rivadas»: manda el apellido si ese operario está guardado solo con él.
 const ultimo=listas.at(-1).exactos;
 if(palabras.length>1&&ultimo.length===1&&!/\s/.test(operarios.find(o=>o.id===ultimo[0]).nombre.trim())&&!listas.slice(0,-1).some(l=>l.exactos.some(id=>!/\s/.test(operarios.find(o=>o.id===id).nombre.trim()))))
  return {operario:ultimo[0],seguro:true,opciones};
 if(!exactos.length&&opciones.length===1)return {operario:opciones[0],seguro:false,opciones};
 return {operario:null,seguro:false,opciones};
}

// ---------- Texto → sucesos (nombre / número / corte) ----------
function sucesos(texto,operarios){
 const limpio=plano(texto).replace(/\blp\s*(?=\d)/g," lp ")
  // El iPhone escribe «23.9.19» al oír 23919: cinco cifras (o siete con el año) son una sola carga.
  .replace(/\d+(?:\.\d+)+/g,m=>{const n=m.replace(/\./g,"");return n.length===5||n.length===7?n:m;})
  // «23.859» y «23,859» son un número; «859,860» son dos.
  .replace(/\b(\d{1,2})[.,](\d{3})\b/g,"$1$2").replace(/(\d)\s*[-–—/]\s*(?=\d)/g,"$1 ").replace(/[.,;:\n!?¡¿]+/g," | ").replace(/[^a-z0-9|]+/g," ");
 const p=limpio.split(" ").filter(Boolean),lista=[];
 let nombre=null,numero=null;
 const cerrarNombre=()=>{if(nombre)lista.push({t:"O",oido:nombre.join(" "),...leerNombre(nombre,operarios)});nombre=null;};
 const cerrarNumero=()=>{if(numero)lista.push({t:"N",oido:numero.join(" "),cifras:numero.join("")});numero=null;};
 for(let i=0;i<p.length;){
  if(p[i]==="|"){cerrarNombre();cerrarNumero();lista.push({t:"|"});i++;continue;}
  const n=numeroEn(p,i);
  if(n){cerrarNombre();(numero??=[]).push(n[0]);i=n[1];continue;}
  cerrarNumero();
  if(p[i]==="nadie"||p[i]==="ninguno"){cerrarNombre();lista.push({t:"O",oido:"nadie",operario:null,nadie:true,opciones:[]});i++;continue;}
  if(!RELLENO.has(p[i])&&p[i].length>1)(nombre??=[]).push(p[i]);
  i++;
 }
 cerrarNombre();cerrarNumero();return lista;
}
// Une cada número con su nombre, tanto «Rivadas la 859» como «la 859 para Rivadas».
function emparejar(lista){
 const orden=lista.filter(s=>s.t!=="|");if(!orden.length)return [];
 const filas=[],nombreAntes=orden[0].t==="O";
 if(nombreAntes){
  let actual=null,usado=false;
  const soltar=()=>{if(actual&&!usado&&actual.operario)filas.push([actual,null]);};
  for(const s of orden){if(s.t==="O"){soltar();actual=s;usado=false;}else{filas.push([actual,s]);usado=true;}}
  soltar();
 }else{
  let sueltos=[];
  for(const s of orden){if(s.t==="N")sueltos.push(s);else if(sueltos.length){for(const n of sueltos)filas.push([s,n]);sueltos=[];}else if(s.operario)filas.push([s,null]);}
  for(const n of sueltos)filas.push([null,n]);
 }
 return filas;
}
function frases(lista){
 const trozos=[[]];for(const s of lista)if(s.t==="|")trozos.push([]);else trozos.at(-1).push(s);
 const llenos=trozos.filter(t=>t.length);
 const completa=t=>t.some(s=>s.t==="N")&&t.some(s=>s.t==="O");
 // Con comas bien puestas cada frase va por su cuenta; si no, se lee todo seguido.
 return llenos.every(t=>completa(t)||t.every(s=>s.t==="O"&&!s.operario))?llenos:[llenos.flat()];
}

// Cargas cuyo número termina en lo dictado: vale «859», «23859» o «LP26-23859».
export function buscarCargas(cifras,cargas){
 if(!/^\d{3,}$/.test(cifras||""))return [];
 return cargas.filter(c=>String(c.codigo).replace(/\D/g,"").endsWith(cifras));
}
export function interpretar(texto,{operarios=[],cargas=[],nuevoId=()=>crypto.randomUUID()}={}){
 const vistas=new Set();
 return frases(sucesos(texto,operarios)).flatMap(emparejar).filter(([o])=>!o?.nadie).map(([o,n])=>{
  const halladas=n?buscarCargas(n.cifras,cargas):[];
  return {id:nuevoId(),oidoNombre:o?.oido||"",oidoCarga:n?.oido||"",operario:o?.operario||"",nombreSeguro:!!o?.seguro,opciones:o?.opciones||[],
   carga:halladas.length===1?halladas[0].codigo:"",opcionesCarga:halladas.length>1?halladas.map(c=>c.codigo):[],confirmada:""};
 // Repetir la misma carga con el mismo operario no es un error: se deja una sola vez.
 }).filter(f=>{const k=f.operario&&(f.carga||f.oidoCarga)?f.operario+"|"+(f.carga||f.oidoCarga):f.id;if(vistas.has(k))return false;vistas.add(k);return true;});
}
export const huella=f=>f.operario+"|"+f.carga;

// ---------- Comprobación con el estado actual del servidor ----------
// cargas: [{codigo,estado:'Sin iniciar'|'En preparación'|'Finalizada',operario_id,operario_nombre}]
// activas: todas las cargas en preparación del almacén (también de otros días).
// hechas=true: cargas ya preparadas. Se cierran con su operario, sin tiempo, y puede haber varias por operario.
export function comprobar(filas,{operarios=[],cargas=[],activas=[],hechas=false}){
 const nombre=id=>operarios.find(o=>o.id===id)?.nombre||"";
 const repetidos=k=>new Set(filas.map(f=>f[k]).filter((v,i,a)=>v&&a.indexOf(v)!==i));
 const dobleOperario=repetidos("operario"),dobleCarga=repetidos("carga");
 const r=filas.map(f=>{
  const errores=[],dudas=[],avisos=[];let hecha=false,cierra=[],cambia="";
  const carga=cargas.find(c=>c.codigo===f.carga),op=nombre(f.operario);
  if(!op)errores.push("Elige el operario.");
  if(!carga)errores.push(f.opcionesCarga?.length?"Hay varias cargas que acaban en "+f.oidoCarga+": elige cuál es.":f.oidoCarga?"No encuentro la carga "+f.oidoCarga+" en el día elegido.":"Elige la carga.");
  const noEsta=!carga&&!f.opcionesCarga?.length&&!!f.oidoCarga;
  if(!hechas&&op&&dobleOperario.has(f.operario))errores.push(op+" sale en más de una carga. Un operario solo puede tener una a la vez.");
  if(carga&&dobleCarga.has(f.carga))errores.push("Esta carga está repetida en la lista.");
  const consta=carga?.estado!=="Sin iniciar"?String(carga?.operario_nombre||"").trim():"";
  if(hechas){
   if(carga&&consta&&carga.operario_id!==f.operario)errores.push(carga.estado==="Finalizada"?"Ya consta terminada por "+consta+".":"La está preparando "+consta+". Cambia primero el operario en la carga.");
  }else if(carga?.estado==="Finalizada")errores.push("Esta carga ya está terminada: no se puede asignar.");
  if(!errores.length&&hechas){
   hecha=carga.estado==="Finalizada"&&!!consta;
   if(hecha)avisos.push("Ya consta así: no se cambia nada.");
   else{if(carga.estado==="Finalizada")avisos.push("Ya está terminada; solo se le pone el operario.");if(!f.nombreSeguro)dudas.push("He oído «"+(f.oidoNombre||"—")+"». ¿Es "+op+"?");}
  }else if(!errores.length){
   if(carga.estado==="En preparación"&&carga.operario_id===f.operario)hecha=true;
   else{
    if(carga.estado==="En preparación"){cambia=carga.operario_nombre||"otro operario";dudas.push("La está preparando "+cambia+". Si sigues, pasará a "+op+".");}
    cierra=activas.filter(c=>c.operario_id===f.operario&&c.codigo!==f.carga).map(c=>c.codigo);
    if(cierra.length)avisos.push(op+" tiene ahora la "+cierra.join(", ")+": se dará por terminada.");
   }
   if(hecha)avisos.push("Ya la tiene asignada: no se cambia nada.");
   else if(!f.nombreSeguro)dudas.unshift("He oído «"+(f.oidoNombre||"—")+"». ¿Es "+op+"?");
  }
  const lista=!errores.length&&(!dudas.length||f.confirmada===huella(f));
  return {fila:f,errores,dudas,avisos,hecha,noEsta,cierra,cambia,lista};
 });
 // Si dos operarios se intercambian las cargas, el servidor cerraría una de ellas al mover la otra.
 if(hechas)return {filas:r,orden:r.filter(x=>x.lista&&!x.hecha),todoListo:r.length>0&&r.every(x=>x.lista),pendientes:r.filter(x=>!x.lista).length};
 const orden=ordenar(r.filter(x=>!x.errores.length&&!x.hecha),cargas);
 for(const x of r)if(orden.cruzadas.includes(x)){x.errores.push("Es un intercambio entre operarios que ya están preparando: no se puede hacer porque una de las cargas quedaría cerrada.");x.lista=false;}
 return {filas:r,orden:orden.lista,todoListo:r.length>0&&r.every(x=>x.lista),pendientes:r.filter(x=>!x.lista).length};
}
// Primero se mueve la carga que hoy tiene un operario que también cambia; si no, se cerraría al darle la nueva.
function ordenar(rs,cargas){
 const lista=[];let quedan=[...rs];
 const dueno=x=>{const c=cargas.find(k=>k.codigo===x.fila.carga);return c?.estado==="En preparación"?c.operario_id:null;};
 while(quedan.length){
  const libre=quedan.find(x=>!quedan.some(y=>y!==x&&dueno(y)===x.fila.operario));
  if(!libre)break;
  lista.push(libre);quedan=quedan.filter(x=>x!==libre);
 }
 return {lista,cruzadas:quedan};
}
// Resumen de lo que el supervisor ha visto en pantalla: si cambia al guardar, hay que volver a enseñarlo.
export const vista=r=>JSON.stringify(r.filas.map(x=>[x.fila.id,x.errores,x.dudas,x.avisos]));
