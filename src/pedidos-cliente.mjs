// «Pedidos por cliente» (Jose, 31/12/2026): el repartidor abre su carga, ve sus clientes con la dirección
// y, al pulsar uno, sus productos con el mismo formato que la comprobación de cargas.
// Sale del PDF de facturas («LPxx-xxxxx DOC») que se guarda con facturas-cliente.mjs. De momento, solo
// administración. Lo marcado se guarda en el servidor (visura_pedidos_marcas); sin cobertura queda en el
// aparato y se envía al recuperarla. Vale la marca más reciente.
import {apodoRepartidor} from "./apodos-repartidores.mjs";
import {matriculaValida,observacionPrincipal} from "./muelle-matriculas.mjs";
import {diaDeTrabajo} from "./control-cargas-preparacion.mjs";
import {pedirIncidencia,nombreTipo,textoError as textoIncidencia} from "./errores-preparacion.mjs";

export const COLA="visura_pedidos_cola_v1:",COPIA="visura_pedidos_copia_v1:";
const sinRed=e=>/failed to fetch|fetch failed|network|timeout|load failed|aborted/i.test(String(e?.message||e));
// Rechazadas de verdad (el cliente o el artículo ya no están en el PDF): reintentar no sirve.
const rechazada=e=>["22023","23503"].includes(String(e?.code||""));
const num=n=>Number(n).toLocaleString("es-ES",{maximumFractionDigits:3});

// Clientes con sus artículos y lo marcado. Una marca hecha con otra cantidad (PDF cambiado) no vale.
export function armarPedidos(datos,cola=[]){
 const marcas=new Map();
 const poner=(c,m,en)=>{const k=c+"|"+m.s,v=marcas.get(k);if(!v||Date.parse(en)>=Date.parse(v.en))marcas.set(k,{...m,en});};
 for(const m of datos?.marcas||[])poner(m.c,m,m.en);
 for(const op of cola)if(op.codigo===datos?.codigo)for(const m of op.marcas||[])poner(op.cliente,m,op.en);
 return (datos?.clientes||[]).map((c,i)=>{
  const articulos=[],abonos=[];
  for(const l of datos.lineas||[]){
   if(l.c!==i)continue;
   const base={sku:l.s,description:l.d,unit:datos.unidades?.[l.s]||""};
   if(l.a>0)abonos.push({...base,qty:l.a});
   if(!(l.q>0))continue;
   const m=marcas.get(c.codigo+"|"+l.s),vale=m&&m.e!=="pendiente"&&Number(m.p)===Number(l.q);
   articulos.push({...base,qty:l.q,estado:vale?m.e:"pendiente",cantidad:vale&&m.e==="incidencia"?Number(m.n):null,tipo:vale?m.t||"":"",nota:vale?m.o||"":""});
  }
  const hechos=articulos.filter(a=>a.estado!=="pendiente").length;
  return {...c,articulos,abonos,hechos,incidencias:articulos.filter(a=>a.estado==="incidencia").length,completo:articulos.length>0&&hechos===articulos.length};
 });
}

// Orden de reparto de la carga. guardado: puesto en esta carga; si no, el de otros días (previos).
// Los clientes sin puesto van al final, en el orden del PDF.
export function ordenReparto(datos,cola=[]){
 const codigos=(datos?.clientes||[]).map(c=>c.codigo),hay=new Set(codigos);
 let orden=datos?.orden||null,en=datos?.ordenEn||0;
 for(const op of cola)if(op.orden&&op.codigo===datos?.codigo&&(!orden||Date.parse(op.en)>=Date.parse(en))){orden=op.orden;en=op.en;}
 let puestos=[];
 if(orden)puestos=orden.filter(c=>hay.has(c));
 else for(const previo of datos?.previos||[]){
  // Se parte del que más clientes comparte; los demás solo colocan a los que falten, detrás de su anterior.
  const suyos=previo.filter(c=>hay.has(c));
  suyos.forEach((c,i)=>{
   if(puestos.includes(c))return;
   const antes=puestos.indexOf(suyos[i-1]),despues=puestos.indexOf(suyos.slice(i+1).find(x=>puestos.includes(x)));
   puestos.splice(antes>=0?antes+1:despues>=0?despues:puestos.length,0,c);
  });
 }
 const con=new Set(puestos);
 return {guardado:!!orden,puestos,codigos:[...puestos,...codigos.filter(c=>!con.has(c))]};
}
const plano=t=>String(t??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
// Todas las palabras escritas, en cualquier orden, en el nombre o la dirección. Sin distinguir acentos ni mayúsculas.
export function coincide(cliente,texto){
 const donde=plano(cliente.nombre+" "+(cliente.direccion||""));
 return plano(texto).split(" ").every(p=>donde.includes(p));
}

// Clientes con alguna incidencia, cada uno solo con los artículos que la tienen.
export const conIncidencias=pedidos=>pedidos.filter(c=>c.incidencias).map(c=>({...c,malos:c.articulos.filter(a=>a.estado==="incidencia")}));

// Lo que ha sobrado al terminar el reparto: {lista:[{s,d,q}],en} o null si aún no lo ha dicho. Lista vacía = no sobra nada.
export function sobraDe(datos,cola=[]){
 let r=datos?.sobra?{lista:datos.sobra,en:datos.sobraEn||0}:null;
 for(const op of cola)if(op.sobra&&op.codigo===datos?.codigo&&(!r||Date.parse(op.en)>=Date.parse(r.en)))r={lista:op.sobra,en:op.en};
 return r;
}
// Lo que se marcó como falta en los clientes, por artículo. Lo roto no puede aparecer después.
export function faltasDe(pedidos){
 const m=new Map();
 for(const c of pedidos)for(const a of c.articulos){
  if(a.estado!=="incidencia"||a.tipo==="roto"||!(a.cantidad<a.qty))continue;
  const f=m.get(a.sku)||{sku:a.sku,description:a.description,unit:a.unit,total:0,clientes:[]},n=Math.round((a.qty-a.cantidad)*1000)/1000;
  f.total=Math.round((f.total+n)*1000)/1000;f.clientes.push({nombre:c.nombre,n});m.set(a.sku,f);
 }
 return [...m.values()];
}
export const repartoTerminado=pedidos=>pedidos.some(c=>c.articulos.length)&&pedidos.every(c=>!c.articulos.length||c.completo);

export function crearPedidos({client,storage,usuario}){
 const KEY=COLA+usuario,CACHE=COPIA+usuario;
 let cola=[],enviando=null,guardada=true;
 try{const v=JSON.parse(storage.getItem(KEY)||"[]");if(Array.isArray(v))cola=v;}catch{}
 const recordar=()=>{try{cola.length?storage.setItem(KEY,JSON.stringify(cola)):storage.removeItem(KEY);guardada=true;}catch{guardada=false;}};
 const copias=()=>{try{const v=JSON.parse(storage.getItem(CACHE)||"[]");return Array.isArray(v)?v:[];}catch{return [];}};
 // Envía por orden. Devuelve {error,perdidas}: sin red o con la sesión caducada se queda en la cola.
 function enviar(){
  return enviando??=(async()=>{
   let error=null,perdidas=0;
   while(cola.length){
    const op=cola[0];let e;
    try{({error:e}=await(op.orden?client.rpc("visura_pedidos_ordenar",{p_codigo:op.codigo,p_clientes:op.orden,p_en:op.en}):
     op.sobra?client.rpc("visura_pedidos_sobrantes_guardar",{p_codigo:op.codigo,p_lista:op.sobra,p_en:op.en}):
     client.rpc("visura_pedidos_marcar",{p_codigo:op.codigo,p_cliente:op.cliente,p_marcas:op.marcas,p_en:op.en})));}catch(x){e=x;}
    if(e&&!rechazada(e)){error=e;break;}
    if(e)perdidas++;
    cola=cola.filter(x=>x!==op);recordar();
   }
   return {error,perdidas};
  })().finally(()=>{enviando=null;});
 }
 return {
  enviar,
  pendientes:()=>cola.length,
  // false: el aparato no tiene sitio y lo no enviado se perdería al cerrar la app.
  guardada:()=>guardada,
  colaDe:codigo=>cola.filter(o=>o.codigo===codigo),
  marcar(codigo,cliente,marcas,en=new Date().toISOString()){
   cola=[...cola,{codigo,cliente,marcas,en}];recordar();
   // También en la copia: una vez enviada sale de la cola y, sin cobertura, no debe volver a pendiente.
   const guardadas=copias(),c=guardadas.find(x=>x.codigo===codigo);
   if(c){c.marcas=[...c.marcas||[],...marcas.map(m=>({c:cliente,...m,en}))];try{storage.setItem(CACHE,JSON.stringify(guardadas));}catch{}}
  },
  ordenar(codigo,orden,en=new Date().toISOString()){
   cola=[...cola.filter(o=>!(o.orden&&o.codigo===codigo&&o!==cola[0])),{codigo,orden,en}];recordar();
   const guardadas=copias(),c=guardadas.find(x=>x.codigo===codigo);
   if(c){c.orden=orden;c.ordenEn=en;try{storage.setItem(CACHE,JSON.stringify(guardadas));}catch{}}
  },
  sobrar(codigo,lista,en=new Date().toISOString()){
   cola=[...cola.filter(o=>!(o.sobra&&o.codigo===codigo&&o!==cola[0])),{codigo,sobra:lista,en}];recordar();
   const guardadas=copias(),c=guardadas.find(x=>x.codigo===codigo);
   if(c){c.sobra=lista;c.sobraEn=en;try{storage.setItem(CACHE,JSON.stringify(guardadas));}catch{}}
  },
  async dia(almacen,fecha){
   let r;
   try{r=await client.rpc("visura_pedidos_dia",{p_almacen:almacen,p_fecha:fecha});}catch(error){r={error};}
   if(r.error){
    // Sin cobertura, la lista del último día consultado: si no, no se podría llegar a las cargas guardadas.
    let copia=null;try{copia=JSON.parse(storage.getItem(CACHE+":dia")||"null");}catch{}
    if(sinRed(r.error)&&copia?.fecha===fecha&&copia.almacen===almacen)return {cargas:copia.cargas,sinRed:true};
    throw r.error;
   }
   let cargas=r.data||[];
   const con=cargas.filter(c=>c.pdf).map(c=>c.codigo);
   if(con.length){
    let s;try{s=await client.rpc("visura_pedidos_sobrantes_leer",{p_codigos:con});}catch{}
    // conSobra: se ha podido leer. Sin ello no se dice nada de lo que sobra.
    if(s?.data)cargas=cargas.map(c=>c.pdf?{...c,conSobra:true,sobra:s.data[c.codigo]?.lista||null,sobraEn:s.data[c.codigo]?.en||null}:c);
   }
   try{storage.setItem(CACHE+":dia",JSON.stringify({almacen,fecha,cargas}));}catch{}
   return {cargas,sinRed:false};
  },
  // La última copia de las tres últimas cargas abiertas queda en el aparato para verlas sin cobertura.
  // El buscador lee todas las del día y no debe echar de la copia a las abiertas (guardar:false).
  async carga(codigo,{guardar=true}={}){
   let r,o=null,s=null;
   try{[r,o,s]=await Promise.all([client.rpc("visura_pedidos_carga",{p_codigo:codigo}),guardar?client.rpc("visura_pedidos_orden_leer",{p_codigo:codigo}):null,guardar?client.rpc("visura_pedidos_sobrantes_leer",{p_codigos:[codigo]}):null]);}catch(error){r={error};}
   if(r.error){
    const copia=sinRed(r.error)&&copias().find(c=>c.codigo===codigo);
    if(copia)return {datos:copia,sinRed:true};
    throw r.error;
   }
   // conOrden: el servidor ya sabe guardar el orden. Si falla esa lectura, se conserva lo último visto.
   if(guardar&&r.data?.codigo){
    const antes=copias().find(c=>c.codigo===codigo);
    r.data={...r.data,...(o?.data?{conOrden:true,orden:o.data.orden,ordenEn:o.data.en,previos:o.data.previos}:
     antes?.conOrden?{conOrden:true,orden:antes.orden,ordenEn:antes.ordenEn,previos:antes.previos}:{}),
     ...(s?.data?{conSobra:true,sobra:s.data[codigo]?.lista||null,sobraEn:s.data[codigo]?.en||null}:
     antes?.conSobra?{conSobra:true,sobra:antes.sobra,sobraEn:antes.sobraEn}:{})};
   }
   if(guardar)try{storage.setItem(CACHE,JSON.stringify([r.data,...copias().filter(c=>c.codigo!==codigo)].slice(0,3)));}catch{}
   return {datos:r.data,sinRed:false};
  }
 };
}
// Al cerrar sesión no quedan clientes en el aparato (lo pendiente de enviar solo lleva códigos).
export function borrarCopias(storage){
 try{for(const k of Object.keys(storage))if(k.startsWith(COPIA))storage.removeItem(k);}catch{}
}

const el=(tag,clase,texto)=>{const e=document.createElement(tag);if(clase)e.className=clase;if(texto!==undefined)e.textContent=texto;return e;};
const boton=(clase,texto,alPulsar)=>{const b=el("button",clase,texto);b.type="button";b.addEventListener("click",alPulsar);return b;};
const enlaceTel=t=>{const a=el("a","pc-tel","📞 "+t);a.href="tel:"+t.replace(/[^+\d]/g,"");return a;};

// subir: solo administración. precargar: guarda las cargas del día (si son 3 o menos) sin tener que abrirlas,
// para el repartidor. alCambiar(enRaiz): avisa de si queda algún paso atrás dentro de la pantalla.
export function montarPedidos({raiz,contexto,subir=null,precargar=false,alCambiar=()=>{},textoError=e=>e?.message||String(e),cada=20000}){
 let almacen="",pedidos=null,nombres=null,dia="",cargas=null,carga=null,datos=null,cliente=null,modo="lista",cursor=0,serial=0,subiendo=false,pintado="";
 // Buscador: datos de cada carga del día, que solo se piden al buscar y se repiten si la carga ha cambiado.
 let indice=new Map(),indexando=false,texto="",desdeBusqueda=false,resumen=false;
 // Orden de reparto que se está cambiando: {codigos,tocar,inicial}. tocar = lista de los ya pulsados, o null.
 let ordenando=null;
 // Lo que sobra al terminar, mientras se apunta: {lista:[{s,d,q}],inicial}.
 let sobrando=null;
 const estado=el("p","status");estado.setAttribute("role","status");estado.setAttribute("aria-live","polite");
 const cuerpo=el("div","pc-cuerpo");
 const buscador=el("input","pc-buscar");buscador.type="search";buscador.autocomplete="off";buscador.enterKeyHint="search";
 buscador.addEventListener("input",()=>{texto=buscador.value;pintar(true);void indexar();});
 buscador.addEventListener("keydown",e=>{if(e.key==="Enter")buscador.blur();});
 const ponerTexto=t=>{texto=buscador.value=t;};
 raiz.replaceChildren(estado,buscador,cuerpo);
 const avisar=(texto="",error=false)=>{estado.textContent=texto;estado.className="status"+(error?" error":"");};
 const visible=()=>!raiz.closest("[hidden]")&&document.visibilityState==="visible";
 const nombreDe=a=>nombres?.de(a)||a.description||a.sku;
 const cantidadDe=a=>num(a.qty)+(a.unit?" "+a.unit:"");
 const puestosDe=()=>ordenReparto(datos,pedidos.colaDe(carga));
 const lista=()=>armarPedidos(datos,pedidos.colaDe(carga));
 const reparto=c=>{const r=apodoRepartidor(c.repartidor),m=matriculaValida(c.matricula);return (r||"SIN REPARTIDOR")+(m?": "+m:"");};
 const arriba=()=>window.scrollTo({top:0,behavior:"instant"});

 const buscando=()=>plano(texto).length>1;
 const firma=c=>JSON.stringify([c.clientes,c.articulos,c.hechos,c.incidencias]);
 const conPdf=()=>(cargas||[]).filter(c=>c.pdf);
 // Para el resumen bastan las cargas con incidencias (o que las tenían, o con marcas aún sin enviar).
 const conAvisos=()=>conPdf().filter(c=>c.incidencias||sobraDe(c,pedidos.colaDe(c.codigo))?.lista.length||indice.has(c.codigo)||pedidos.colaDe(c.codigo).length);
 async function indexar(){
  if(indexando||!pedidos||carga||!(buscando()||resumen))return;
  const p=pedidos,mio=indice,faltan=(resumen?conAvisos():conPdf()).filter(c=>mio.get(c.codigo)?.firma!==firma(c));
  if(!faltan.length)return;
  indexando=true;pintar();
  await Promise.all(faltan.map(async c=>{
   try{const {datos}=await p.carga(c.codigo,{guardar:false});if(datos?.codigo)mio.set(c.codigo,{firma:firma(c),datos});}catch{}
  }));
  indexando=false;
  // Mientras tanto se ha cambiado de fecha, de sesión o se ha subido un PDF: empezar de nuevo.
  if(mio!==indice)return indexar();
  if(!carga)pintar(true);
 }
 function tarjetaCliente(c,alPulsar,reparte,puesto){
  const b=boton("pc-tarjeta"+(c.incidencias?" pc-aviso":c.completo?" pc-hecha":""),undefined,alPulsar);
  b.append(el("b","pc-nombre",(puesto?puesto+". ":"")+c.nombre),el("span","pc-direccion",c.direccion||"Sin dirección en el PDF"));
  if(reparte)b.append(el("span","pc-obs",reparte));
  const partes=[];if(c.articulos.length)partes.push(c.hechos+"/"+c.articulos.length+(c.articulos.length===1?" artículo":" artículos"));
  if(c.incidencias)partes.push("⚠ "+c.incidencias+(c.incidencias===1?" incidencia":" incidencias"));if(c.abonos.length)partes.push(c.articulos.length?"lleva abono":"solo abono");
  b.append(el("small","",partes.join(" · ")));return b;
 }
 // Clientes de todas las cargas de la fecha que coinciden con lo escrito.
 function verResultados(){
  const caja=el("div","mm-lista"),salen=[];
  for(const c of conPdf()){
   const d=indice.get(c.codigo)?.datos;
   if(d)for(const x of armarPedidos(d,pedidos.colaDe(c.codigo)))if(coincide(x,texto))salen.push([x,c,d]);
  }
  salen.sort((a,b)=>a[0].nombre.localeCompare(b[0].nombre,"es"));
  const sinLeer=conPdf().filter(c=>!indice.has(c.codigo)),fecha=dia.split("-").reverse().join("/");
  if(indexando&&sinLeer.length)caja.append(el("p","muted","Buscando…"));
  else{
   caja.append(el("p","muted",(salen.length===1?"1 cliente":salen.length+" clientes")+" en las cargas del "+fecha));
   if(sinLeer.length)caja.append(el("p","status error","No se ha podido buscar en: "+sinLeer.map(c=>c.codigo).join(", ")));
  }
  for(const [x,c,d] of salen)caja.append(tarjetaCliente(x,()=>{desdeBusqueda=true;abrirCarga(c.codigo,x.codigo,d);},reparto(c)+" · "+c.codigo));
  cuerpo.replaceChildren(caja);
 }

 // ── Resumen de incidencias del día, por repartidor y cliente ──
 function verResumen(){
  const cab=el("div","pc-cabecera");cab.append(el("h2","","Incidencias del "+dia.split("-").reverse().join("/")));
  const caja=el("div","mm-lista"),miran=conAvisos(),sinLeer=miran.filter(c=>!indice.has(c.codigo));let total=0,clientes=0,sobran=0,grupo="";
  for(const c of [...miran].sort((a,b)=>reparto(a).localeCompare(reparto(b),"es")||a.codigo.localeCompare(b.codigo))){
   const d=indice.get(c.codigo)?.datos;if(!d)continue;
   const orden=ordenReparto(d,pedidos.colaDe(c.codigo)).codigos;
   const malos=conIncidencias(armarPedidos(d,pedidos.colaDe(c.codigo))).sort((a,b)=>orden.indexOf(a.codigo)-orden.indexOf(b.codigo));
   const sobra=sobraDe(c,pedidos.colaDe(c.codigo));
   for(const x of malos){
    if(grupo!==reparto(c)){grupo=reparto(c);caja.append(el("h2","",grupo));}
    const b=boton("pc-tarjeta pc-aviso",undefined,()=>{desdeBusqueda=true;abrirCarga(c.codigo,x.codigo,d);});
    b.append(el("b","pc-nombre",x.nombre),el("small","",c.codigo+(x.direccion?" · "+x.direccion:"")));
    for(const a of x.malos)b.append(el("span","pc-malo",nombreDe(a)+": "+textoIncidencia({tipo:a.tipo,cantidad_pedida:a.qty,cantidad_encontrada:a.cantidad})+(a.nota?" · "+a.nota:"")));
    caja.append(b);total+=x.malos.length;clientes++;
   }
   if(sobra?.lista.length){
    if(grupo!==reparto(c)){grupo=reparto(c);caja.append(el("h2","",grupo));}
    const b=boton("pc-tarjeta pc-sobra",undefined,()=>abrirCarga(c.codigo));
    b.append(el("b","pc-nombre","Sobró al terminar"),el("small","",c.codigo));lineasSobra(b,sobra.lista,d,c.codigo);caja.append(b);sobran+=sobra.lista.length;
   }else if(sobra&&malos.length)caja.append(el("p","muted",c.codigo+": reparto terminado, no sobró nada."));
  }
  if(indexando&&sinLeer.length)cab.append(el("p","muted","Cargando…"));
  else{
   cab.append(el("p","muted",total?total+(total===1?" artículo":" artículos")+" en "+clientes+(clientes===1?" cliente":" clientes")+". Solo sale lo que ya se ha marcado con ⚠.":"No hay ninguna incidencia marcada."));
   if(sobran)cab.append(el("p","muted",sobran===1?"Al terminar sobró 1 artículo.":"Al terminar sobraron "+sobran+" artículos."));
   if(conPdf().some(c=>!c.conSobra))cab.append(el("p","status error","No se ha podido leer lo que sobró en los repartos."));
   if(sinLeer.length)cab.append(el("p","status error","No se ha podido leer: "+sinLeer.map(c=>c.codigo).join(", ")));
  }
  cuerpo.replaceChildren(cab,caja);
 }

 // ── Pantalla 1: cargas del día ──
 function verCargas(){
  if(cargas&&resumen){verResumen();return;}
  if(cargas&&buscando()){verResultados();return;}
  const barra=el("div","mm-barra"),fecha=el("input");fecha.type="date";fecha.value=dia;fecha.setAttribute("aria-label","Fecha de carga");
  fecha.addEventListener("change",()=>{if(!fecha.value){fecha.value=dia;return;}dia=fecha.value;cargas=null;indice=new Map();void refrescar();});
  const etiqueta=el("label","pc-subir",subiendo?"Subiendo…":"Subir PDF de facturas"),archivo=el("input");
  archivo.type="file";archivo.accept="application/pdf,.pdf";archivo.multiple=true;archivo.disabled=subiendo;
  archivo.addEventListener("change",()=>{void subirPdf([...archivo.files]);});
  etiqueta.append(archivo);barra.append(fecha);if(subir)barra.append(etiqueta);
  const caja=el("div","mm-lista"),con=(cargas||[]).filter(c=>c.pdf),sin=(cargas||[]).filter(c=>!c.pdf);
  if(con.length){
   const n=con.reduce((t,c)=>t+c.incidencias,0);
   barra.append(boton("pc-resumen"+(n?" pc-aviso":""),"⚠ Incidencias del día ("+n+")",()=>{resumen=true;ponerTexto("");pintar(true);arriba();void indexar();}));
  }
  if(cargas&&!con.length)caja.append(el("p","muted",subir?"No hay pedidos con esta fecha. Sube los PDF de facturas («LPxx-xxxxx DOC») de las cargas.":"No tienes pedidos con esta fecha."));
  for(const c of [...con].sort((a,b)=>reparto(a).localeCompare(reparto(b),"es")||a.codigo.localeCompare(b.codigo))){
   const b=boton("pc-tarjeta"+(c.articulos&&c.hechos===c.articulos?" pc-hecha":""),undefined,()=>abrirCarga(c.codigo));
   b.append(el("b","mm-matricula",reparto(c)));
   const o=observacionPrincipal([c.observaciones].filter(Boolean));if(o)b.append(el("span","pc-obs",o));
   b.append(el("small","",c.codigo+" · "+c.clientes+(c.clientes===1?" cliente":" clientes")+" · "+c.hechos+"/"+c.articulos+" artículos"+(c.incidencias?" · ⚠ "+c.incidencias:"")+textoSobra(c)));
   caja.append(b);
  }
  if(sin.length)caja.append(el("p","muted",(subir?"Sin PDF de facturas: ":"Todavía sin pedidos: ")+sin.map(c=>c.codigo).join(", ")));
  cuerpo.replaceChildren(barra,caja);
 }
 async function subirPdf(archivos){
  if(!archivos.length||subiendo)return;
  subiendo=true;pintar(true);
  try{const r=await subir(archivos,t=>avisar(t));await refrescar();avisar(r.texto,r.error);}
  catch(error){avisar("No se han podido subir los PDF: "+textoError(error),true);}
  finally{subiendo=false;indice=new Map();pintar(true);}
 }

 // ── Pantalla 2: clientes de la carga ──
 function verClientes(){
  const info=(cargas||[]).find(c=>c.codigo===carga),orden=puestosDe();
  const todos=lista().filter(c=>!plano(texto)||coincide(c,texto)).sort((a,b)=>orden.codigos.indexOf(a.codigo)-orden.codigos.indexOf(b.codigo));
  const cab=el("div","pc-cabecera");cab.append(el("h2","",info?reparto(info):carga),el("small","",carga+(info?.observaciones?" · "+info.observaciones:"")));
  if(datos.conOrden&&datos.clientes.length>1){
   cab.append(boton("pc-ordenar","↕ Ordenar para el reparto",empezarOrden));
   const nuevos=orden.codigos.length-orden.puestos.length;
   if(orden.puestos.length&&(!orden.guardado||nuevos))cab.append(el("p","muted",(orden.guardado?"":"Colocados como la última vez. Si hoy cambia algo, pulsa «Ordenar». ")+
    (nuevos?(nuevos===1?"Hay 1 cliente sin colocar, al final.":"Hay "+nuevos+" clientes sin colocar, al final."):"")));
  }
  const zona=avisoSobra();if(zona)cab.append(zona);
  const caja=el("div","mm-lista");
  const grupos=[["Faltan",todos.filter(c=>c.articulos.length&&!c.completo)],["Preparados",todos.filter(c=>c.completo)],["Solo abono",todos.filter(c=>!c.articulos.length)]];
  for(const [titulo,parte] of grupos){
   if(!parte.length&&titulo==="Solo abono")continue;
   caja.append(el("h2","",titulo+" ("+parte.length+")"));
   for(const c of parte){
    caja.append(tarjetaCliente(c,()=>{cliente=c.codigo;cursor=0;avisar();pintar(true);arriba();},undefined,orden.puestos.indexOf(c.codigo)+1));
   }
  }
  cuerpo.replaceChildren(cab,caja);
 }

 // ── Ordenar: pulsar los clientes en el orden de reparto, o mover uno a su puesto ──
 function empezarOrden(){
  const o=puestosDe();ponerTexto("");avisar();
  ordenando={codigos:o.codigos,tocar:o.puestos.length?null:[],inicial:JSON.stringify(o.codigos)};
  pintar(true);arriba();
 }
 const ordenFinal=()=>ordenando.tocar?[...ordenando.tocar,...ordenando.codigos.filter(c=>!ordenando.tocar.includes(c))]:ordenando.codigos;
 const ordenCambiado=()=>ordenando.tocar?ordenando.tocar.length>0:JSON.stringify(ordenando.codigos)!==ordenando.inicial;
 function verOrden(){
  const x=ordenando,por=new Map(datos.clientes.map(c=>[c.codigo,c])),n=x.codigos.length;
  const cab=el("div","pc-cabecera");cab.append(el("h2","","Orden de reparto"));
  const vistas=el("div","pc-vistas");
  for(const [toca,t] of [[true,"Pulsar en orden"],[false,"Mover uno"]]){
   const b=boton("",t,()=>{if(toca===!!x.tocar)return;x.codigos=ordenFinal();x.tocar=toca?[]:null;pintar(true);});
   b.setAttribute("aria-pressed",String(toca===!!x.tocar));vistas.append(b);
  }
  cab.append(vistas,el("p","muted",x.tocar?"Pulsa los clientes en el orden en que los vas a servir. Si te equivocas, pulsa otra vez para quitarle el número.":
   "Toca el número y elige su puesto, o usa las flechas."));
  const caja=el("div","pc-filas");
  x.codigos.forEach((codigo,i)=>{
   const c=por.get(codigo),datosDe=el("span","pc-quien");datosDe.append(el("b","",c.nombre),el("small","",c.direccion||""));
   if(x.tocar){
    const v=x.tocar.indexOf(codigo),b=boton("pc-orden"+(v>=0?" pc-puesto":""),undefined,()=>{v>=0?x.tocar.splice(v,1):x.tocar.push(codigo);pintar(true);});
    b.setAttribute("aria-pressed",String(v>=0));b.append(el("span","pc-num",v>=0?String(v+1):""),datosDe);caja.append(b);return;
   }
   const mover=a=>{x.codigos.splice(i,1);x.codigos.splice(a,0,codigo);pintar(true);};
   const f=el("div","pc-orden"),s=el("select","pc-num");s.setAttribute("aria-label","Puesto de "+c.nombre);
   for(let k=0;k<n;k++){const o=el("option","",String(k+1));o.value=k;s.append(o);}
   s.value=i;s.addEventListener("change",()=>mover(Number(s.value)));
   const sube=boton("pc-flecha","▲",()=>mover(i-1)),baja=boton("pc-flecha","▼",()=>mover(i+1));
   sube.disabled=!i;baja.disabled=i===n-1;sube.setAttribute("aria-label","Subir "+c.nombre);baja.setAttribute("aria-label","Bajar "+c.nombre);
   f.append(s,datosDe,sube,baja);caja.append(f);
  });
  const pie=el("div","pc-pie"),falta=x.tocar?n-x.tocar.length:0;
  const guardar=boton("pc-todo",falta&&falta<n?"Guardar (faltan "+falta+", al final)":"Guardar orden",guardarOrden);guardar.disabled=!!x.tocar&&falta===n;
  pie.append(guardar);cuerpo.replaceChildren(cab,caja,pie);
 }
 function guardarOrden(){
  const orden=ordenFinal(),en=new Date().toISOString(),p=pedidos;
  p.ordenar(carga,orden,en);datos.orden=orden;datos.ordenEn=en;ordenando=null;serial++;
  avisar("Orden guardado.");pintar(true);arriba();void enviar(p);
 }

 // ── Al terminar el reparto: ¿sobra mercancía? Se compara con lo que faltó en los clientes ──
 const sobra=()=>sobraDe(datos,pedidos.colaDe(carga));
 const textoSobra=c=>{const s=sobraDe(c,pedidos.colaDe(c.codigo));return s?s.lista.length?" · sobra "+s.lista.length:" · no sobra nada":"";};
 const nombreSobra=x=>x.s?nombreDe({sku:x.s,description:x.d}):x.d;
 const unidadDe=(d,sku)=>{const u=sku&&d.unidades?.[sku];return u?" "+u:"";};
 const faltoA=f=>f.clientes.map(c=>c.nombre+(f.clientes.length>1?" ("+num(c.n)+")":"")).join(", ");
 function lineasSobra(caja,lista,d,codigo){
  const faltas=faltasDe(armarPedidos(d,pedidos.colaDe(codigo)));
  for(const x of lista){
   const f=x.s&&faltas.find(y=>y.sku===x.s),s=el("span","pc-malo",num(x.q)+unidadDe(d,x.s)+" · "+nombreSobra(x));
   s.append(el("small","",f?"Faltó "+num(f.total)+" en "+faltoA(f)+(x.q>f.total?". Sobra más de lo que faltó.":x.q<f.total?". Sin aparecer: "+num(Math.round((f.total-x.q)*1000)/1000)+".":""):"No consta que faltara en ningún cliente."));
   caja.append(s);
  }
 }
 function avisoSobra(){
  const s=sobra();
  if(!datos.conSobra||!s&&!repartoTerminado(lista()))return null;
  const z=el("div","pc-fin pc-zona");
  if(!s){z.append(el("strong","","Reparto terminado"),el("p","","¿Sobra alguna mercancía en el camión?"),
   boton("pc-todo","No sobra nada",()=>guardarSobra([])),boton("pc-ordenar","Sí, apuntar lo que sobra",empezarSobra));return z;}
  z.append(el("strong","",s.lista.length?"Sobró al terminar":"✓ No sobró nada"));
  lineasSobra(z,s.lista,datos,carga);z.append(boton("pc-ordenar","Cambiar",empezarSobra));return z;
 }
 function empezarSobra(){
  const l=(sobra()?.lista||[]).map(x=>({...x}));ponerTexto("");avisar();
  sobrando={lista:l,inicial:JSON.stringify(l)};pintar(true);arriba();
 }
 function verSobra(){
  const x=sobrando,faltas=faltasDe(lista()),cab=el("div","pc-cabecera"),caja=el("div","pc-filas");
  cab.append(el("h2","","¿Qué ha sobrado?"),el("p","muted","Pon la cantidad de lo que queda en el camión. Si no está en la lista, búscalo arriba."));
  const poner=(art,q)=>{
   const v=x.lista.find(y=>y.s===art.s&&(art.s||y.d===art.d));
   if(!(q>0))x.lista=x.lista.filter(y=>y!==v);else if(v)v.q=q;else x.lista.push({...art,q});
   pintar(true);
  };
  const filaDe=(art,falta)=>{
   const v=x.lista.find(y=>y.s===art.s&&(art.s||y.d===art.d)),q=v?.q||0,nombre=nombreSobra(art);
   const f=el("div","pc-orden"+(q?" pc-puesto":"")),quien=el("span","pc-quien");
   quien.append(el("b","",nombre),el("small","",falta?"Faltó "+num(falta.total)+unidadDe(datos,art.s)+" en "+faltoA(falta):art.s?(datos.unidades?.[art.s]||art.s):"Escrito a mano"));
   const n=el("input","pc-num");n.type="text";n.inputMode="decimal";n.autocomplete="off";n.value=q?String(q).replace(".",","):"";n.placeholder="0";n.setAttribute("aria-label","Cantidad que sobra de "+nombre);
   n.addEventListener("change",()=>{const t=n.value.trim().replace(",",".");if(t&&!/^\d{1,5}(\.\d{1,3})?$/.test(t)){avisar("Escribe la cantidad con números.",true);n.value=q||"";return;}avisar();poner(art,Number(t));});
   const menos=boton("pc-flecha","−",()=>poner(art,Math.max(0,q-1))),mas=boton("pc-flecha","+",()=>poner(art,q+1));
   menos.disabled=!q;menos.setAttribute("aria-label","Quitar uno de "+nombre);mas.setAttribute("aria-label","Añadir uno de "+nombre);
   f.append(quien,menos,n,mas);caja.append(f);
  };
  const corto=t=>String(t||"").slice(0,300);
  if(buscando()){
   const vistos=new Map();for(const l of datos.lineas||[])if(!vistos.has(l.s))vistos.set(l.s,{s:l.s,d:corto(l.d||l.s)});
   const palabras=plano(texto).split(" "),salen=[...vistos.values()].filter(a=>{const donde=plano(nombreSobra(a)+" "+a.d+" "+a.s);return palabras.every(p=>donde.includes(p));});
   caja.append(el("h2","","En esta carga ("+salen.length+")"));
   for(const a of salen.slice(0,40))filaDe(a,faltas.find(f=>f.sku===a.s));
   if(salen.length>40)caja.append(el("p","muted","Hay más: escribe algo más del nombre."));
   const mano=corto(texto.trim());
   caja.append(boton("pc-ordenar","No es de esta carga: añadir «"+mano+"»",()=>{ponerTexto("");buscador.blur();if(x.lista.some(y=>!y.s&&y.d===mano))pintar(true);else poner({s:"",d:mano},1);}));
   caja.append(boton("pc-ordenar","Volver a lo apuntado",()=>{ponerTexto("");buscador.blur();pintar(true);}));
  }else{
   if(faltas.length)caja.append(el("h2","","Faltó en algún cliente"));
   for(const f of faltas)filaDe({s:f.sku,d:corto(f.description||f.sku)},f);
   const otros=x.lista.filter(y=>!y.s||!faltas.some(f=>f.sku===y.s));
   if(otros.length)caja.append(el("h2","","Otros artículos"));
   for(const y of otros)filaDe({s:y.s,d:y.d});
   if(!faltas.length&&!otros.length)caja.append(el("p","muted","No se marcó ninguna falta. Busca arriba el artículo que ha sobrado."));
  }
  const pie=el("div","pc-pie");
  pie.append(boton("pc-todo",x.lista.length?"Guardar lo que sobra ("+x.lista.length+")":"Guardar: no sobra nada",()=>guardarSobra(sobrando.lista)));
  cuerpo.replaceChildren(cab,caja,pie);
 }
 function guardarSobra(l){
  const en=new Date().toISOString(),p=pedidos;
  p.sobrar(carga,l,en);datos.sobra=l;datos.sobraEn=en;sobrando=null;ponerTexto("");serial++;
  avisar(l.length?"Guardado lo que sobra.":"Guardado: no sobra nada.");pintar(true);arriba();void enviar(p);
 }

 // ── Pantalla 3: productos del cliente ──
 function verProductos(){
  const c=lista().find(x=>x.codigo===cliente);
  if(!c){cliente=null;desdeBusqueda=false;ponerTexto("");verClientes();avisar("Ese cliente ya no está en el PDF de la carga.",true);return;}
  const cab=el("div","pc-cabecera pc-fija");
  cab.append(el("h2","",c.nombre),el("span","pc-direccion",c.direccion||"Sin dirección en el PDF"));
  if(c.telefono)cab.append(enlaceTel(c.telefono));
  if(c.articulos.length){
   cab.append(el("strong","pc-progreso",c.hechos+"/"+c.articulos.length+" comprobados"+(c.incidencias?" · "+c.incidencias+(c.incidencias===1?" incidencia":" incidencias"):"")));
   const vistas=el("div","pc-vistas");vistas.setAttribute("role","group");vistas.setAttribute("aria-label","Vista");
   for(const [v,t] of [["lista","Lista"],["uno","Uno a uno"]]){const b=boton("",t,()=>{modo=v;cursor=0;pintar(true);});b.setAttribute("aria-pressed",String(modo===v));vistas.append(b);}
   cab.append(vistas);
  }
  const caja=el("div",modo==="uno"?"pc-uno":"pc-filas");
  if(modo==="uno"&&c.articulos.length)unoAUno(caja,c);else for(const a of c.articulos)caja.append(fila(c,a));
  cuerpo.replaceChildren(cab,caja);
  const faltan=c.articulos.filter(a=>a.estado==="pendiente");
  if(faltan.length&&modo==="lista")cuerpo.append(boton("pc-todo","✓ Pedido completo",()=>{
   if(confirm("¿Marcar como correctos los "+faltan.length+" artículos que faltan de "+c.nombre+"?"))marcar(c,faltan.map(a=>({s:a.sku,p:a.qty,e:"ok"})));}));
  if(c.completo){
   const fin=el("div","pc-fin");fin.append(el("strong","",c.incidencias?"Pedido comprobado, con incidencias":"✓ Pedido completo"),datos.conSobra&&repartoTerminado(lista())&&!sobra()?boton("pc-todo","Era el último: ¿sobra algo?",()=>{cliente=null;desdeBusqueda=false;empezarSobra();}):
    boton("pc-todo","Volver a los clientes",()=>{atras();}));cuerpo.append(fin);
  }
  if(c.abonos.length){
   const ab=el("div","pc-abonos");ab.append(el("h3","","Abono en factura (no se entrega)"));
   for(const a of c.abonos)ab.append(el("p","",cantidadDe(a)+" · "+nombreDe(a)));cuerpo.append(ab);
  }
  ajustar();
 }
 function fila(c,a){
  const f=el("div","pc-fila pc-"+a.estado),linea=el("div","pc-linea");
  const inc=boton("pc-inc","⚠",()=>{void incidencia(c,a);});inc.setAttribute("aria-label","Incidencia de "+nombreDe(a));
  const ok=boton("pc-cant",(a.estado==="ok"?"✓ ":"")+cantidadDe(a),()=>marcar(c,[{s:a.sku,p:a.qty,e:a.estado==="ok"?"pendiente":"ok"}]));
  ok.setAttribute("aria-pressed",String(a.estado==="ok"));ok.setAttribute("aria-label",(a.estado==="ok"?"Deshacer correcto: ":"Marcar correcto: ")+nombreDe(a)+" · "+cantidadDe(a));
  linea.append(inc,el("span","pc-desc",nombreDe(a)),ok);f.append(linea);
  if(a.estado==="incidencia")f.append(notaDe(c,a));
  return f;
 }
 function notaDe(c,a){
  const p=el("p","pc-nota","Hay "+num(a.cantidad)+" · "+(nombreTipo(a.tipo)||"Incidencia")+(a.nota?" · "+a.nota:"")+" ");
  p.append(boton("pc-quitar","Quitar",()=>marcar(c,[{s:a.sku,p:a.qty,e:"pendiente"}])));return p;
 }
 function unoAUno(caja,c){
  // Primero lo que falta; si no falta nada, se repasa todo.
  const orden=c.completo?c.articulos:c.articulos.filter(a=>a.estado==="pendiente");
  cursor=(cursor%orden.length+orden.length)%orden.length;
  const a=orden[cursor],t=el("section","pc-tarjeta-uno pc-"+a.estado);
  t.append(el("small","",(c.completo?"Artículo ":"Falta ")+(cursor+1)+" de "+orden.length),el("strong","pc-uno-cant",cantidadDe(a)),el("b","pc-uno-desc",nombreDe(a)),el("small","",a.sku));
  if(a.estado==="incidencia")t.append(notaDe(c,a));
  const nav=el("div","pc-nav");nav.append(boton("","← Anterior",()=>{cursor--;pintar(true);}),boton("","Saltar →",()=>{cursor++;pintar(true);}));
  const acc=el("div","pc-acciones");
  acc.append(boton("pc-uno-ok",a.estado==="ok"?"Deshacer ✓":"✓ Correcto",e=>{
   // Un doble toque no debe dar por bueno el artículo siguiente sin verlo.
   if(e.timeStamp-ultimo<400)return;ultimo=e.timeStamp;marcar(c,[{s:a.sku,p:a.qty,e:a.estado==="ok"?"pendiente":"ok"}]);}),boton("pc-uno-inc","⚠ Incidencia",()=>{void incidencia(c,a);}));
  caja.append(t,nav,acc);
 }
 let ultimo=-1000;
 // Letra más pequeña si el nombre no cabe en una línea y, si aun así no cabe, dos líneas.
 function ajustar(){
  for(const d of cuerpo.querySelectorAll(".pc-desc")){
   d.style.fontSize="";d.classList.remove("pc-larga");
   let s=parseFloat(getComputedStyle(d).fontSize);
   while(d.scrollWidth>d.clientWidth&&s>12)d.style.fontSize=(s-=.5)+"px";
   if(d.scrollWidth>d.clientWidth)d.classList.add("pc-larga");
  }
 }
 async function incidencia(c,a){
  const r=await pedirIncidencia({...a,description:nombreDe(a)},a.estado==="incidencia"?a:null,{sinMotivo:true,tipos:["falta","roto"]});
  if(r&&pedidos)marcar(c,[{s:a.sku,p:a.qty,e:"incidencia",n:r.cantidad,t:r.tipo,o:r.nota}]);
 }
 function marcar(c,marcas){
  const p=pedidos,en=new Date().toISOString();p.marcar(carga,c.codigo,marcas,en);serial++;
  datos.marcas=[...datos.marcas||[],...marcas.map(m=>({c:c.codigo,...m,en}))];pintar(true);void enviar(p);
 }
 async function enviar(p=pedidos){
  const {error,perdidas}=await p.enviar();
  if(p!==pedidos)return;
  if(error)avisar(p.guardada()?"Sin enviar: "+(sinRed(error)?"no hay conexión":textoError(error))+". Queda guardado en este aparato y se enviará solo.":
   "Sin enviar y sin sitio en este aparato: no cierres la app hasta tener conexión.",true);
  else if(perdidas){await refrescar({silencio:true});avisar("Hay marcas que ya no corresponden al PDF actual. Revisa el pedido.",true);}
  else if(estado.textContent.startsWith("Sin enviar"))avisar();
 }

 function pintar(forzar=false){
  const clave=JSON.stringify([carga,cliente,modo,cursor,dia,cargas,carga&&datos&&[lista(),puestosDe(),datos.conOrden,datos.conSobra,sobra()],texto,indexando,ordenando,sobrando,resumen]);
  if(!forzar&&clave===pintado)return;
  pintado=clave;
  if(carga&&datos)ordenando?verOrden():sobrando?verSobra():cliente?verProductos():verClientes();else if(!carga)verCargas();
  alCambiar(!carga&&!resumen);
  buscador.hidden=!!cliente||(resumen&&!carga)||!!ordenando||(carga?!datos:!conPdf().length&&!texto);
  buscador.placeholder=sobrando?"Buscar artículo que ha sobrado":carga?"Buscar cliente en esta carga":"Buscar cliente en todas las cargas";
  buscador.setAttribute("aria-label",buscador.placeholder);
 }
 function abrirCarga(codigo,suCliente=null,yaLeidos=null){
  carga=codigo;cliente=suCliente;datos=yaLeidos;cursor=0;buscador.blur();
  if(!suCliente)ponerTexto("");
  if(datos)pintar(true);else{buscador.hidden=true;cuerpo.replaceChildren();}
  arriba();void refrescar();
 }
 async function refrescar({silencio=false}={}){
  const mio=++serial,p=pedidos;
  if(!p)return;
  if(!silencio)avisar("Cargando…");
  if(p.pendientes())await enviar(p);
  if(mio!==serial||p!==pedidos)return;
  try{
   if(carga){
    const r=await p.carga(carga);if(mio!==serial||p!==pedidos)return;
    if(!r.datos?.codigo)throw Error("esta carga ya no tiene PDF de facturas");
    datos=r.datos;if(indice.has(carga))indice.get(carga).datos=datos;pintar(!silencio);
    if(r.sinRed)avisar("Sin conexión: se ve lo último que se cargó en este aparato.",true);
    else if(!silencio||estado.classList.contains("error")&&!p.pendientes())avisar();
   }else{
    const r=await p.dia(almacen,dia);if(mio!==serial||p!==pedidos)return;
    cargas=r.cargas;pintar(!silencio);
    if(r.sinRed)avisar("Sin conexión: se ve lo último que se cargó en este aparato.",true);
    else{if(!silencio||estado.classList.contains("error")&&!p.pendientes())avisar();void indexar();if(precargar)void guardarCargas(p);}
   }
  }catch(error){if(mio===serial&&p===pedidos){if(!carga)pintar(true);avisar("No se ha podido actualizar: "+(sinRed(error)?"no hay conexión":textoError(error))+".",true);}}
 }
 const precargadas=new Map();
 async function guardarCargas(p){
  if(conPdf().length>3)return;
  for(const c of conPdf()){
   if(precargadas.get(c.codigo)===firma(c)||p!==pedidos)continue;
   try{const r=await p.carga(c.codigo);if(!r.sinRed)precargadas.set(c.codigo,firma(c));}catch{}
  }
 }
 // Un paso atrás dentro de la pantalla. false = ya estaba en la lista de cargas.
 function atras(){
  if(sobrando){if(JSON.stringify(sobrando.lista)===sobrando.inicial||confirm("¿Salir sin guardar lo que sobra?")){sobrando=null;ponerTexto("");avisar();pintar(true);arriba();}return true;}
  if(ordenando){if(!ordenCambiado()||confirm("¿Salir sin guardar el orden?")){ordenando=null;pintar(true);arriba();}return true;}
  if(cliente&&desdeBusqueda){desdeBusqueda=false;cliente=carga=datos=null;avisar();pintar(true);arriba();void refrescar();return true;}
  if(cliente){cliente=null;avisar();pintar(true);arriba();return true;}
  if(carga){carga=null;datos=null;ponerTexto("");pintar(true);arriba();void refrescar();return true;}
  if(resumen){resumen=false;pintar(true);arriba();return true;}
  return false;
 }
 const refrescarSolo=()=>{if(pedidos&&!subiendo&&!ordenando&&!sobrando&&visible()&&!document.querySelector("dialog[open]"))void refrescar({silencio:true});};
 setInterval(refrescarSolo,cada);
 document.addEventListener("visibilitychange",refrescarSolo);
 window.addEventListener("online",refrescarSolo);
 window.addEventListener("resize",()=>{if(cliente&&visible())ajustar();});
 return {
  atras,
  abrir(){
   const x=contexto();almacen=x.almacen;nombres=x.nombres;pedidos=crearPedidos(x);
   dia=diaDeTrabajo(new Date());cargas=carga=datos=cliente=null;indice=new Map();desdeBusqueda=resumen=false;ordenando=sobrando=null;ponerTexto("");buscador.hidden=true;
   nombres?.descargar().then(cambio=>{if(cambio)pintar(true);}).catch(()=>{});
   return refrescar();
  },
  cerrar(){serial++;precargadas.clear();pedidos=nombres=null;cargas=carga=datos=cliente=null;indice=new Map();desdeBusqueda=resumen=false;ordenando=sobrando=null;ponerTexto("");buscador.hidden=true;avisar();cuerpo.replaceChildren();}
 };
}
