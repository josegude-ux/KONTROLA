// Panel de cargas · espacio del aparato.
// El navegador solo deja unos 5 MB en localStorage. Con meses de cargas se llenaba y entonces
// ni entraban las cargas nuevas del servidor ni se podía guardar la sesión (el panel quedaba sin rol,
// sin cargas nuevas y sin marcas de impresa). Aquí las cargas antiguas pasan a IndexedDB, en el mismo
// aparato y sin perder nada: solo salen de localStorage cuando consta que ya están escritas en el archivo.
export const PREFIJO_CARGAS="control_cargas_prueba_integrada_2";
export const DIAS_A_MANO=3;
const HUECO_MINIMO=100000;
const CLAVE_HUECO="visura_prueba_hueco";
const SCOPE=/^_visura_[a-f0-9]{24}$/;

export function diaDeCarga(r){
 const s=String(r?.date||""),m=/^(\d{2})\/(\d{2})\/(\d{2}|\d{4})$/.exec(s);
 if(m)return (m[3].length===2?"20":"")+m[3]+"-"+m[2]+"-"+m[1];
 return /^\d{4}-\d{2}-\d{2}$/.test(s)?s:"";
}
export function fechaCorte(ahora=new Date(),dias=DIAS_A_MANO){
 const d=new Date(ahora.getTime());d.setDate(d.getDate()-dias);
 return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
// Una carga sin fecha reconocible nunca se considera antigua.
export function esAntigua(r,corte){const d=diaDeCarga(r);return !!r?.id&&!!d&&d<corte;}

export function hayHueco(storage,tamano=HUECO_MINIMO){
 try{storage.setItem(CLAVE_HUECO,"x".repeat(tamano));return true;}catch{return false;}
 finally{try{storage.removeItem(CLAVE_HUECO);}catch{}}
}

export function abrirArchivo(scope,idb=globalThis.indexedDB){
 const abrir=()=>new Promise((ok,mal)=>{
  // Safari puede dejar esta apertura sin respuesta: no se bloquea el panel por ello.
  const reloj=setTimeout(()=>mal(Error("El archivo de cargas no responde")),5000);
  const req=idb.open("visura_cargas_archivo"+scope,1);
  req.onupgradeneeded=()=>{req.result.createObjectStore("cargas",{keyPath:"id"});};
  req.onsuccess=()=>{clearTimeout(reloj);ok(req.result);};req.onerror=()=>{clearTimeout(reloj);mal(req.error);};
 });
 async function usar(modo,accion){
  const db=await abrir();
  try{return await new Promise((ok,mal)=>{
   const tx=db.transaction("cargas",modo);let req;
   tx.oncomplete=()=>ok(req?.result);tx.onerror=tx.onabort=()=>mal(tx.error||Error("Archivo de cargas no disponible"));
   req=accion(tx.objectStore("cargas"));
  });}finally{db.close();}
 }
 return {
  leer:async()=>await usar("readonly",s=>s.getAll())||[],
  guardar:filas=>usar("readwrite",s=>{for(const f of filas)s.put(f);}),
  borrar:ids=>usar("readwrite",s=>{for(const id of ids)s.delete(id);}),
  vaciar:()=>usar("readwrite",s=>{s.clear();})
 };
}

// Guardado del panel: lo reciente en localStorage y lo antiguo en el archivo del aparato.
export function crearAlmacenCargas({scope,clave,storage,archivo=abrirArchivo(scope),ahora=()=>new Date()}){
 const archivadas=new Map(); // id → JSON que consta escrito en el archivo
 const cortes=()=>[fechaCorte(ahora()),fechaCorte(ahora(),0)];
 function escribir(loads){
  const filas=loads.map(r=>({r,json:JSON.stringify(r)}));
  let fallo=null;
  for(const corte of cortes()){
   const quedan=filas.filter(({r,json})=>!(esAntigua(r,corte)&&archivadas.get(r.id)===json));
   try{storage.setItem(clave,"["+quedan.map(f=>f.json).join(",")+"]");fallo=null;}
   catch(e){fallo=e;continue;}
   if(hayHueco(storage))return;
  }
  if(fallo)throw fallo;
 }
 async function archivar(loads,corte=cortes()[0]){
  const filas=loads.filter(r=>esAntigua(r,corte)).map(r=>({id:r.id,json:JSON.stringify(r)})).filter(f=>archivadas.get(f.id)!==f.json);
  if(!filas.length)return 0;
  await archivo.guardar(filas);
  for(const f of filas)archivadas.set(f.id,f.json);
  return filas.length;
 }
 return {
  escribir,archivar,
  // Archiva primero lo antiguo y, si aun así no cabe, también lo anterior a hoy.
  async guardar(loads){
   await archivar(loads);
   try{escribir(loads);if(hayHueco(storage))return;}catch{}
   await archivar(loads,cortes()[1]);
   escribir(loads);
  },
  // Cargas archivadas que no están ya a mano (si está en los dos sitios vale la de localStorage).
  async recuperar(loads){
   const aMano=new Set(loads.map(r=>r.id)),out=[];
   for(const f of await archivo.leer()){
    let r;try{r=JSON.parse(f.json);}catch{continue;}
    archivadas.set(f.id,f.json);
    if(!aMano.has(f.id))out.push(r);
   }
   return out;
  },
  // Quita del archivo lo que ya no está en la lista (tras restaurar una copia o eliminar las cargas).
  async podar(loads){
   const vivas=new Set(loads.map(r=>r.id)),sobran=[...archivadas.keys()].filter(id=>!vivas.has(id));
   if(sobran.length)await archivo.borrar(sobran);
   for(const id of sobran)archivadas.delete(id);
  }
 };
}

// Al abrir la app, ANTES de conectar con el servidor: con el almacenamiento lleno la sesión no se guarda.
export async function liberarEspacio({storage=globalThis.localStorage,abrir=abrirArchivo,ahora=()=>new Date()}={}){
 let movidas=0;
 const claves=[];
 for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k?.startsWith(PREFIJO_CARGAS)&&SCOPE.test(k.slice(PREFIJO_CARGAS.length)))claves.push(k);}
 for(const clave of claves){
  try{
   const raw=storage.getItem(clave),loads=JSON.parse(raw||"[]");
   if(!Array.isArray(loads))continue;
   const corte=fechaCorte(ahora()),antiguas=loads.filter(r=>esAntigua(r,corte));
   if(!antiguas.length)continue;
   await abrir(clave.slice(PREFIJO_CARGAS.length)).guardar(antiguas.map(r=>({id:r.id,json:JSON.stringify(r)})));
   if(storage.getItem(clave)!==raw)continue; // otra pestaña acaba de escribir: no se toca
   storage.setItem(clave,JSON.stringify(loads.filter(r=>!esAntigua(r,corte))));
   movidas+=antiguas.length;
  }catch{/* Se queda como estaba. */}
 }
 return movidas;
}
// Para las pantallas que solo leen (Control de Cargas).
export async function cargasArchivadas(scope,abrir=abrirArchivo){
 try{return (await abrir(scope).leer()).flatMap(f=>{try{return [JSON.parse(f.json)];}catch{return [];}});}catch{return [];}
}
