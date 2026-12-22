// Informes de yogures y leche (pedidos por Jose el 22/12/2026) a partir de las hojas de carga
// que se suben en «Etiquetas de carga»: resumen del día y evolución del trabajo.
// Aquí solo se leen páginas, se calculan totales y se pintan las hojas; el guardado está en
// informe-lacteos-ui.mjs. Lo que pone la hoja es lo que se prepara (Jose, 22/12).
// Las devoluciones no cuentan, como los envases en las otras cargas: son cosa del repartidor.
import {extraerCabeceras,formatearRuta} from "./etiquetas-carga.mjs";

const limpiar=t=>String(t??"").replace(/\s+/g," ").trim();
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};
const redondear=n=>Math.round(n*1000)/1000;
const RE_PRD=/\bPRD\d{5,}\b/i;
const RE_CARGA=/(?:Cab\s*)?carga:[^,]*,\s*([A-Z]{1,4}\d{2}-\d{3,})/i;

// «1.475,99» → 1475.99 · «-12» → -12. Siempre formato español: el punto es de miles.
function numeroEs(t){
  const s=limpiar(t).replace(/\s/g,"");
  if(!/^-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/.test(s))return null;
  return Number(s.replace(/\./g,"").replace(",","."));
}
function fechaIso(d,m,a){
  const y=a.length===2?"20"+a:a,iso=y+"-"+m+"-"+d,f=new Date(iso+"T00:00:00Z");
  return Number.isNaN(f.getTime())||f.toISOString().slice(0,10)!==iso?"":iso;
}

const minutos=(a,b)=>a&&b?Math.abs(Date.parse(a+":00Z")-Date.parse(b+":00Z"))/60000:Infinity;

export const FAMILIAS=[["yogur","Yogur"],["leche","Leche"],["queso","Queso"],["nata","Nata"],["mantequilla","Mantequilla"],["otros","Otros"]];
export function familiaDe(descripcion){
  const d=limpiar(descripcion).toUpperCase();
  if(/\bYOGUR(?:ES)?\b|\bBIFIDUS\b|\bK[EÉ]FIR\b/.test(d))return "yogur";
  if(/\bMANTEQUILLA\b/.test(d))return "mantequilla";
  if(/\bQUESO\b/.test(d))return "queso";
  if(/\bNATA\b/.test(d))return "nata";
  if(/\bLECHE\b/.test(d))return "leche";
  return "otros";
}

function columnas(items){
  const buscar=re=>items.find(i=>re.test(limpiar(i.text)));
  const desc=buscar(/^Descripci[oó]n$/i),total=buscar(/^Total$/i),prevista=buscar(/^Prevista$/i);
  const unidad=buscar(/^C[oó]d\.?\s*ud\.?\s*1$/i)||buscar(/^ud\.?\s*1$/i),lote=buscar(/^N[ºo°]\s*lote$|^lote$/i);
  if(!desc||!total||!prevista||!unidad||!lote)return null;
  return {y:Math.max(desc.y,prevista.y,unidad.y),descX:desc.x,loteX:lote.x,totalX:total.x,previstaX:prevista.x,unidadX:unidad.x};
}

/**
 * Lee las páginas de un PDF y devuelve una hoja por carga:
 * {codigo,fecha,ruta,pesoKg,impresa,clientes:[{nombre,codigo}],lineas:[{c,s,d,q,u,l,f}],problemas:[]}
 * (c = posición del cliente, s = referencia, d = descripción, q = cantidad, u = unidad, l = ubicación, f = familia).
 * Las cantidades negativas son devoluciones: solo sirven para cuadrar el total (ver soloPreparacion). Cada cliente se comprueba contra el «TOTAL:»
 * impreso en la hoja: si no cuadra, se anota en problemas y esa hoja no debe guardarse.
 */
export function extraerHojas(pages,origen=""){
  const hojas=[];let hoja=null,bloque=null,cols=null;
  const cerrar=()=>{
    if(!bloque)return;
    const suma=redondear(bloque.lineas.reduce((t,l)=>t+l.q,0));
    if(bloque.total===null)bloque.hoja.problemas.push(bloque.nombre+": falta el total de la hoja");
    else if(Math.abs(suma-bloque.total)>0.0015)bloque.hoja.problemas.push(bloque.nombre+": las líneas suman "+suma+" y la hoja dice "+bloque.total);
    if(!bloque.hoja.bloques.some(b=>b.clave===bloque.clave&&JSON.stringify(b.lineas)===JSON.stringify(bloque.lineas)))bloque.hoja.bloques.push(bloque);
    bloque=null;
  };
  for(const page of pages||[]){
    const items=(page?.items||[]).filter(i=>limpiar(i?.text));
    const buscar=re=>{for(const i of items){const m=i.text.match(re);if(m)return m;}return null;};
    const cab=extraerCabeceras([page],origen)[0];
    const esInicio=items.some(i=>/^\s*Repartidor:\s*\S/i.test(i.text));
    if(esInicio){
      cerrar();hoja=null;cols=null;
      if(!cab)continue;
      const f=buscar(/Fecha carga:\s*(\d{2})\/(\d{2})\/(\d{4}|\d{2})\b/i),p=buscar(/Peso carga:\s*(-?[\d.,]+)/i);
      const imp=items.map(i=>limpiar(i.text).match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::\d{2})?$/)).find(Boolean);
      const dia=imp&&fechaIso(imp[1],imp[2],imp[3]),impresa=dia?dia+"T"+imp[4].padStart(2,"0")+":"+imp[5]:"";
      const nombre=limpiar(cab.cliente)||"Sin nombre",clave=cab.codigoCliente||nombre.toUpperCase();
      // La misma carga puede venir impresa dos veces en un PDF: son hojas distintas. Una sola
      // impresión puede cambiar de minuto entre páginas: hasta 2 minutos y cliente nuevo, es la misma.
      // Hoja por cliente o conjunta: son listados distintos y sus líneas no se mezclan.
      const agrupada=cab.tipo==="cliente",vis=items.find(i=>/^N[ºo°]\s*visitas:/i.test(limpiar(i.text)));
      // La cifra viene aparte, a la derecha de «Nº visitas:».
      const visitas=vis&&limpiar([vis,...items.filter(i=>i!==vis&&Math.abs(i.y-vis.y)<=2&&i.x>vis.x).sort((x,y)=>x.x-y.x)].map(i=>i.text).join(" ")).match(/visitas:\s*(\d{1,3})\b/i);
      hoja=hojas.find(h=>h.codigo===cab.carga&&h.agrupada===agrupada&&(h.impresa===impresa||(minutos(h.impresa,impresa)<=2&&!h.bloques.some(x=>x.clave===clave))));
      if(!hoja){hoja={codigo:cab.carga,fecha:"",ruta:cab.ruta,pesoKg:null,impresa,agrupada,visitas:0,origen,bloques:[],problemas:[]};hojas.push(hoja);}
      if(impresa>hoja.impresa)hoja.impresa=impresa;
      if(!agrupada&&visitas)hoja.visitas=Math.min(+visitas[1],300);
      if(f)hoja.fecha=fechaIso(f[1],f[2],f[3])||hoja.fecha;
      if(p&&numeroEs(p[1])!==null)hoja.pesoKg=numeroEs(p[1]);
      bloque={hoja,nombre,codigo:cab.codigoCliente||"",clave,lineas:[],total:null};
    }
    // Tras el «TOTAL:» de la mercancía vienen palés y firmas: no cuentan.
    if(!bloque||bloque.total!==null)continue;
    const nuevas=columnas(items);cols=nuevas||cols;
    if(!cols)continue;
    const inicio=nuevas?nuevas.y+2:0;
    const totalItem=items.filter(i=>/^TOTAL:$/i.test(limpiar(i.text))&&i.y>inicio).sort((a,b)=>a.y-b.y)[0];
    const fin=totalItem?totalItem.y-2:Infinity;
    const zona=items.filter(i=>i.y>inicio&&i.y<fin);
    const filas=zona.filter(i=>RE_PRD.test(i.text)&&i.x<cols.descX-4).sort((a,b)=>a.y-b.y);
    filas.forEach((fila,n)=>{
      const arriba=n?(filas[n-1].y+fila.y)/2:fila.y-14;
      const abajo=n+1<filas.length?(fila.y+filas[n+1].y)/2:Math.min(fin,fila.y+14);
      const celdas=zona.filter(i=>i.y>=arriba&&i.y<abajo);
      const cerca=(a,b)=>Math.abs(a.y-fila.y)-Math.abs(b.y-fila.y);
      const unidad=celdas.filter(i=>i.x>(cols.previstaX+cols.unidadX)/2&&/^[A-ZÁÉÍÓÚÑ.]+$/i.test(limpiar(i.text))).sort(cerca)[0];
      const cantidad=celdas.filter(i=>i.x>(cols.loteX+cols.totalX)/2&&i.x<cols.previstaX-2&&numeroEs(i.text)!==null)
        .sort((a,b)=>Math.abs(a.x-cols.totalX)-Math.abs(b.x-cols.totalX))[0];
      const sku=fila.text.match(RE_PRD)[0].toUpperCase();
      const d=limpiar(celdas.filter(i=>i.x>=cols.descX-4&&i.x<cols.loteX-4).sort((a,b)=>Math.round(a.y-b.y)||a.x-b.x).map(i=>i.text).join(" "));
      if(!unidad||!cantidad){hoja.problemas.push(bloque.nombre+": no se lee la cantidad de "+sku);return;}
      const izquierda=celdas.filter(i=>i!==fila&&i.x<fila.x&&Math.abs(i.y-fila.y)<=2).map(i=>i.text).join(" ");
      const l=limpiar(izquierda+" "+fila.text.slice(0,fila.text.search(RE_PRD)));
      bloque.lineas.push({s:sku,d,q:numeroEs(cantidad.text),u:limpiar(unidad.text).toUpperCase(),l,f:familiaDe(d)});
    });
    if(totalItem){
      const v=items.filter(i=>Math.abs(i.y-totalItem.y)<=2&&i.x>totalItem.x&&i.x<cols.previstaX-2&&numeroEs(i.text)!==null).sort((a,b)=>b.x-a.x)[0];
      bloque.total=v?numeroEs(v.text):null;
      if(!v){hoja.problemas.push(bloque.nombre+": no se lee el total");bloque.total=redondear(bloque.lineas.reduce((t,x)=>t+x.q,0));}
    }
  }
  cerrar();
  return hojas.map(({bloques,...h})=>{
    const clientes=[],lineas=[];
    for(const b of bloques){
      let c=clientes.findIndex(x=>x.clave===b.clave);
      if(c<0){c=clientes.length;clientes.push({clave:b.clave,nombre:b.nombre,codigo:b.codigo});}
      for(const l of b.lineas)if(l.q!==0)lineas.push({c,...l});
    }
    if(!h.fecha)h.problemas.push("no se lee la fecha de carga");
    if(!h.impresa)h.problemas.push("no se lee la fecha de impresión");
    return {...h,clientes:clientes.map(({nombre,codigo})=>({nombre,codigo})),lineas};
  });
}

// La hoja conjunta no dice los clientes, solo «Nº visitas»: se apuntan como clientes sin nombre
// ({v:1}) para que las entregas salgan bien en los dos informes.
export function conVisitas(hoja){
  const clientes=[...hoja.clientes];
  while(clientes.length<(hoja.visitas||0))clientes.push({nombre:(clientes[0]?.nombre||"")+" · visita "+(clientes.length+1),codigo:"",v:1});
  return {...hoja,clientes};
}
// Quita las devoluciones y los clientes que solo devuelven: no son trabajo de preparación.
export function soloPreparacion(hoja){
  const sirven=(hoja.lineas||[]).filter(l=>num(l.q)>0),nuevo=new Map(),clientes=[];
  for(const l of sirven)if(!nuevo.has(l.c))nuevo.set(l.c,clientes.push((hoja.clientes||[])[l.c]||{nombre:"",codigo:""})-1);
  if(sirven.length)clientes.push(...(hoja.clientes||[]).filter(c=>c.v));
  return {...hoja,clientes,lineas:sirven.map(l=>({...l,c:nuevo.get(l.c)}))};
}
// ¿Es una hoja de la preparación de yogures y leche? Jose sube los PDF mezclados (22/12) y muchas
// cargas normales llevan algo de leche. La decide el repartidor: los lácteos los llevan solo estos
// cinco (Jose, 22/12), tanto en hojas por cliente como en hojas conjuntas de clientes pequeños.
// Ojo: «CF102» y parecidos son repartidores de cargas normales.
//  · "si": repartidor de lácteos y algún lácteo que preparar.
//  · "duda": repartidor de lácteos sin lácteos, otro repartidor FC con lácteos, o cualquier otro
//    con mayoría de lácteos y yogur. Se avisa en pantalla, nunca se descarta en silencio.
//  · "no": lo demás.
const RUTAS_LACTEOS=new Set(["FC 121","FC 126","FC 127","FC 141","FC 146"]);
export function clasificarHoja(hoja){
  const l=soloPreparacion(hoja).lineas,lacteas=l.filter(x=>x.f!=="otros").length;
  if(RUTAS_LACTEOS.has(hoja.ruta))return lacteas?"si":l.length||hoja.problemas?.length?"duda":"no";
  if(lacteas&&/^FC\b/.test(hoja.ruta))return "duda";
  return lacteas*2>l.length&&l.some(x=>x.f==="yogur")?"duda":"no";
}
// ¿Es una carga de lácteos del panel? No entran en «Frío del día» (Jose, 22/12). Lo es si la lleva un
// repartidor de lácteos con algún lácteo, o si más de la mitad de sus referencias lo son: las cargas
// guardadas antes de la 0.3.129 no tienen el código del repartidor. Una carga normal con algo de queso
// o mantequilla sigue contando.
export function esCargaDeLacteos(carga){
  const l=(carga?.products||[]).filter(p=>num(p.qty)>0),lacteas=l.filter(p=>familiaDe(p.description)!=="otros").length;
  return lacteas>0&&(RUTAS_LACTEOS.has(formatearRuta(carga.repartidorCodigo))||lacteas*2>l.length);
}
// Números de las cargas de lácteos según el servidor, para que los informes salgan igual en todos los
// aparatos: las que cumplen la regla anterior y las hojas de lácteos subidas en «Etiquetas de carga»
// (el panel no guarda en el servidor el código del repartidor). Por fechas o por números de carga. Solo lee.
export async function leerCodigosLacteos(client,{almacen,desde,hasta,codigos=null}){
  const salida=new Set(),TAM=500;
  if(codigos&&!codigos.length)return salida;
  const leer=async(tabla,campos,vale)=>{
    for(let i=0;;i+=TAM){
      let q=client.from(tabla).select(campos).eq("almacen",almacen);
      q=codigos?q.in("codigo",codigos):q.gte("fecha",desde).lte("fecha",hasta);
      const {data,error}=await q.order("codigo").range(i,i+TAM-1);
      if(error)throw error;
      for(const f of data||[])if(vale(f))salida.add(limpiar(f.codigo));
      if((data||[]).length<TAM)return;
    }
  };
  await Promise.all([
    leer("kontrola_cargas","codigo,productos",f=>esCargaDeLacteos({products:Array.isArray(f.productos)?f.productos:[]})),
    leer("visura_lacteos_hojas","codigo",()=>true),
  ]);
  return salida;
}
export const esLactea=hoja=>(hoja?.lineas||[]).some(l=>l.f!=="otros");

// De varias hojas de la misma carga vale siempre la impresa más tarde (Jose, 22/12). Si son de la
// misma hora es la misma impresión repartida o repetida en varios PDF: se juntan sus clientes.
export function elegirHojas(hojas){
  const mejor=new Map();
  for(const h of hojas||[]){
    const v=mejor.get(h.codigo);
    if(!v||h.impresa>v.impresa){mejor.set(h.codigo,h);continue;}
    if(h.impresa!==v.impresa||h.agrupada!==v.agrupada)continue;
    const clave=c=>c.codigo||c.nombre.toUpperCase(),clientes=[...v.clientes],lineas=[...v.lineas];
    h.clientes.forEach((c,i)=>{
      if(clientes.some(x=>clave(x)===clave(c)))return;
      const n=clientes.push(c)-1;for(const l of h.lineas)if(l.c===i)lineas.push({...l,c:n});
    });
    mejor.set(h.codigo,{...v,clientes,lineas,problemas:[...new Set([...v.problemas,...h.problemas])]});
  }
  return [...mejor.values()];
}

// ── Resumen del día ──
const NO_BULTO=new Set(["KG","PALET"]);
const sumarUnidad=(mapa,u,q)=>mapa.set(u,redondear((mapa.get(u)||0)+q));
export const cantidadesTxt=mapa=>[...mapa].sort((a,b)=>b[1]-a[1]).map(([u,q])=>fmt(q)+" "+u).join(" · ");
export const fmt=n=>num(n).toLocaleString("es-ES",{maximumFractionDigits:3,useGrouping:"always"});

// hojas: filas del servidor {codigo,fecha,ruta,peso_kg,clientes,lineas} de un mismo día de carga.
export function resumenDia(hojas,dia=""){
  const articulos=new Map(),cargas=[],clientesDia=new Set();
  for(const h of (hojas||[]).map(soloPreparacion).filter(esLactea)){
    const totales=new Map(),clientes=h.clientes||[];
    for(const [i,c] of clientes.entries())clientesDia.add(c.codigo||c.nombre||h.codigo+"#"+i);
    for(const l of h.lineas||[]){
      const q=num(l.q),cli=clientes[l.c],quien=cli?.codigo||cli?.nombre||h.codigo+"#"+l.c;
      const k=l.s+"|"+l.u;
      if(!articulos.has(k))articulos.set(k,{sku:l.s,descripcion:l.d,unidad:l.u,ubicacion:l.l||"",familia:l.f,cantidad:0,quienes:new Set()});
      const a=articulos.get(k);a.cantidad=redondear(a.cantidad+q);a.quienes.add(quien);if(!a.ubicacion&&l.l)a.ubicacion=l.l;
      sumarUnidad(totales,l.u,q);
    }
    cargas.push({codigo:h.codigo,ruta:h.ruta,pesoKg:h.peso_kg===null||h.peso_kg===undefined?null:num(h.peso_kg),clientes:clientes.length,totales});
  }
  const orden=(a,b)=>(a.ubicacion?0:1)-(b.ubicacion?0:1)||a.ubicacion.localeCompare(b.ubicacion,"es",{numeric:true})||a.descripcion.localeCompare(b.descripcion,"es");
  const listar=m=>[...m.values()].map(({quienes,...a})=>({...a,clientes:quienes.size})).sort(orden);
  const lista=listar(articulos);
  const familias=FAMILIAS.map(([clave,nombre])=>{
    const suyos=lista.filter(a=>a.familia===clave),totales=new Map();
    for(const a of suyos)sumarUnidad(totales,a.unidad,a.cantidad);
    return {clave,nombre,articulos:suyos,totales};
  }).filter(f=>f.articulos.length);
  return {dia,cargas:cargas.sort((a,b)=>a.codigo.localeCompare(b.codigo)),clientes:clientesDia.size,familias};
}

// ── Evolución ──
export const AGRUPAR=[["dia","Por día"],["mes","Por mes"],["anio","Por año"]];
const MESES=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
export const fechaES=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||"")?d.split("-").reverse().join("/"):"";
// Periodo que se consulta: por día → el mes de «dia»; por mes → su año; por año → todo.
export function rangoEvolucion(agrupar,dia){
  const y=dia.slice(0,4),m=dia.slice(5,7);
  if(agrupar==="dia")return {desde:y+"-"+m+"-01",hasta:new Date(Date.UTC(+y,+m,0)).toISOString().slice(0,10),titulo:MESES[+m-1]+" de "+y};
  if(agrupar==="mes")return {desde:y+"-01-01",hasta:y+"-12-31",titulo:"año "+y};
  return {desde:"2020-01-01",hasta:"2099-12-31",titulo:"todos los años"};
}
export function etiquetaPeriodo(agrupar,periodo){
  if(agrupar==="dia")return fechaES(periodo);
  if(agrupar==="mes"){const m=MESES[+periodo.slice(5,7)-1];return m[0].toUpperCase()+m.slice(1);}
  return periodo.slice(0,4);
}
const CAMPOS=["cargas","entregas","lineas","yogur","leche","otros","kg","peso"];
export function resumenEvolucion(filas,agrupar,dia){
  const r=(filas||[]).map(f=>{const x={periodo:String(f.periodo).slice(0,10)};for(const c of CAMPOS)x[c]=num(f[c]);x.bultos=redondear(x.yogur+x.leche+x.otros);x.etiqueta=etiquetaPeriodo(agrupar,x.periodo);return x;}).sort((a,b)=>a.periodo.localeCompare(b.periodo));
  const total={};for(const c of [...CAMPOS,"bultos"])total[c]=redondear(r.reduce((t,f)=>t+f[c],0));
  return {agrupar,...rangoEvolucion(agrupar,dia),filas:r,total,maximo:Math.max(0,...r.map(f=>f.bultos))};
}

// ── Modelo común de hoja: lo usan la pantalla, la impresión y el PDF ──
// Bloques: {tipo:"tabla",titulo,nota,cols:[{t,w,n}],filas:[[…]],total:[…]} o {tipo:"barras",titulo,filas:[{t,v,txt}]}
export function hojaDia(r){
  const cuantos=(n,uno,varios)=>fmt(n)+" "+(n===1?uno:varios);
  const bloques=[];
  for(const f of r.familias)bloques.push({tipo:"tabla",titulo:f.nombre,nota:cantidadesTxt(f.totales),
    cols:[{t:"Ubic.",w:12},{t:"Referencia",w:15,m:1},{t:"Artículo",w:45},{t:"Clientes",w:10,n:1},{t:"Cantidad",w:18,n:1,b:1}],
    filas:f.articulos.map(a=>[a.ubicacion||"—",a.sku,a.descripcion,fmt(a.clientes),fmt(a.cantidad)+" "+a.unidad])});
  if(r.cargas.length)bloques.push({tipo:"tabla",titulo:"Cargas incluidas",nota:"",
    cols:[{t:"Carga",w:16},{t:"Ruta",w:12},{t:"Clientes",w:10,n:1},{t:"Peso kg",w:14,n:1},{t:"Cantidades",w:48,n:1}],
    filas:r.cargas.map(c=>[c.codigo,c.ruta,fmt(c.clientes),c.pesoKg===null?"—":fmt(c.pesoKg),cantidadesTxt(c.totales)||"—"])});
  return {titulo:"Yogures y leche · Resumen del día "+fechaES(r.dia),
    sub:r.cargas.length?cuantos(r.cargas.length,"carga","cargas")+" · "+cuantos(r.clientes,"cliente","clientes"):"",
    vacio:r.cargas.length?"":"No hay hojas guardadas con fecha de carga "+fechaES(r.dia)+".",bloques,archivo:"Yogures_y_leche_dia_"+r.dia+".pdf"};
}
export function hojaEvolucion(e){
  const cols=[{t:e.agrupar==="dia"?"Día":e.agrupar==="mes"?"Mes":"Año",w:14},{t:"Cargas",w:8,n:1},{t:"Entregas",w:10,n:1},{t:"Líneas",w:9,n:1},{t:"Yogur",w:10,n:1},{t:"Leche",w:10,n:1},{t:"Otros",w:9,n:1},{t:"Bultos",w:10,n:1,b:1},{t:"Kg granel",w:10,n:1}];
  const fila=(t,f)=>[t,fmt(f.cargas),fmt(f.entregas),fmt(f.lineas),fmt(f.yogur),fmt(f.leche),fmt(f.otros),fmt(f.bultos),fmt(Math.round(f.kg*10)/10)];
  const bloques=e.filas.length?[
    {tipo:"tabla",titulo:"",nota:"",cols,filas:e.filas.map(f=>fila(f.etiqueta,f)),total:fila("TOTAL",e.total)},
    {tipo:"barras",titulo:"Bultos",maximo:e.maximo,filas:e.filas.map(f=>({t:f.etiqueta,v:f.bultos,txt:fmt(f.bultos)}))}]:[];
  return {titulo:"Yogures y leche · Evolución · "+e.titulo,
    sub:e.filas.length?"Entregas = clientes de cada carga. Bultos = packs, cajas y piezas sueltas, sin los kilos a granel. Otros = queso, nata, mantequilla y demás.":"",
    vacio:e.filas.length?"":"No hay hojas guardadas en este periodo.",bloques,
    archivo:"Yogures_y_leche_evolucion_"+e.titulo.replace(/[^a-z0-9ñ]+/gi,"_")+".pdf"};
}

const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function cuerpoHtml(h){
  const clase=c=>(c.n?"n":"")+(c.b?" b":"")+(c.m?" il-largo":"");
  const tabla=b=>'<section class="il-bloque">'+(b.titulo?"<h3>"+esc(b.titulo)+(b.nota?" <span>"+esc(b.nota)+"</span>":"")+"</h3>":"")+
    '<div class="il-scroll"><table><thead><tr>'+b.cols.map(c=>'<th class="'+clase(c)+'">'+esc(c.t)+"</th>").join("")+"</tr></thead><tbody>"+
    b.filas.map(f=>"<tr>"+f.map((v,i)=>'<td class="'+clase(b.cols[i])+'">'+esc(v)+"</td>").join("")+"</tr>").join("")+
    (b.total?'<tr class="il-total">'+b.total.map((v,i)=>'<td class="'+clase(b.cols[i])+'">'+esc(v)+"</td>").join("")+"</tr>":"")+"</tbody></table></div></section>";
  const barras=b=>'<section class="il-bloque"><h3>'+esc(b.titulo)+"</h3>"+b.filas.map(f=>'<div class="il-barra"><span>'+esc(f.t)+'</span><i><b style="width:'+(b.maximo?Math.max(0,f.v*100/b.maximo).toFixed(1):0)+'%"></b></i><span class="n">'+esc(f.txt)+"</span></div>").join("")+"</section>";
  return '<div class="il-hoja"><h2>'+esc(h.titulo)+"</h2>"+(h.sub?'<p class="il-sub">'+esc(h.sub)+"</p>":"")+(h.vacio?'<p class="il-vacio">'+esc(h.vacio)+"</p>":"")+h.bloques.map(b=>b.tipo==="barras"?barras(b):tabla(b)).join("")+"</div>";
}
export const INFORME_LACTEOS_CSS='.il-hoja{font:14px/1.35 Arial,Helvetica,sans-serif;color:#14202c}.il-hoja h2{font-size:19px;margin:0 0 4px}.il-sub{color:#5a6875;font-size:12px;margin:0 0 10px}.il-vacio{font-size:15px}.il-bloque{margin:0 0 16px}.il-hoja h3{font-size:15px;margin:0 0 4px;border-bottom:2px solid #0B2647;padding-bottom:3px}.il-hoja h3 span{font-weight:400;font-size:12px;color:#5a6875}.il-scroll{overflow-x:auto}.il-hoja table{width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums}.il-hoja th,.il-hoja td{border-bottom:1px solid #dde5ee;padding:5px 4px;text-align:left;vertical-align:top}.il-hoja .n{text-align:right;white-space:nowrap}.il-hoja td.b{font-weight:700}.il-total td{font-weight:700;border-top:2px solid #0B2647}.il-barra{display:grid;grid-template-columns:86px 1fr 60px;gap:8px;align-items:center;margin:4px 0;font-size:12.5px}.il-barra i{background:#eef2f6;height:14px;border-radius:3px;overflow:hidden}.il-barra i b{display:block;height:100%;background:#0B2647}@media screen and (max-width:620px){.il-hoja .il-largo{display:none}.il-hoja table{font-size:11.5px}.il-hoja th,.il-hoja td{padding:5px 3px}}';
export const htmlInforme=h=>'<!doctype html><html lang="es"><meta charset="utf-8"><title>'+esc(h.titulo)+"</title><style>@page{size:A4 portrait;margin:11mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0}tr,.il-barra{break-inside:avoid}h3{break-after:avoid}"+INFORME_LACTEOS_CSS+"</style><body>"+cuerpoHtml(h)+"</body></html>";

export async function pdfInforme(h,{pdfLib=null}={}){
  const {PDFDocument,StandardFonts,rgb}=pdfLib||await import("../vendor/pdf-lib.min.mjs");
  const doc=await PDFDocument.create();doc.setTitle(h.titulo);doc.setCreator("VISURA PREPARA");
  const normal=await doc.embedFont(StandardFonts.Helvetica),negrita=await doc.embedFont(StandardFonts.HelveticaBold);
  const W=595.28,H=841.89,M=32,ancho=W-2*M,azul=rgb(.043,.149,.278),negro=rgb(.08,.12,.17),gris=rgb(.35,.41,.46),linea=rgb(.87,.9,.93);
  const seguro=(t,f)=>[...limpiar(t)].map(c=>{try{f.encodeText(c);return c;}catch{return "?";}}).join("");
  const partir=(t,f,s,w)=>{const out=[];let a="";for(const p of seguro(t,f).split(" ")){const x=a?a+" "+p:p;if(!a||f.widthOfTextAtSize(x,s)<=w)a=x;else{out.push(a);a=p;}}out.push(a);return out;};
  let page,y;const nueva=()=>{page=doc.addPage([W,H]);y=H-M;};nueva();
  const texto=(t,x,f,s,c)=>page.drawText(t,{x,y,size:s,font:f,color:c});
  const parrafo=(t,f,s,c)=>{for(const l of partir(t,f,s,ancho)){if(y-s*1.3<M)nueva();y-=s*1.3;texto(l,M,f,s,c);}};
  parrafo(h.titulo,negrita,15,negro);if(h.sub)parrafo(h.sub,normal,8.5,gris);if(h.vacio)parrafo(h.vacio,normal,12,negro);
  const titulo=b=>{
    if(y<M+70)nueva();
    y-=22;if(!b.titulo)return;
    texto(b.titulo,M,negrita,12,azul);
    if(b.nota){const x=M+negrita.widthOfTextAtSize(b.titulo,12)+8;texto(partir(b.nota,normal,8.5,W-M-x)[0],x,normal,8.5,gris);}
    y-=5;page.drawLine({start:{x:M,y},end:{x:W-M,y},thickness:1.4,color:azul});
  };
  for(const b of h.bloques){
    titulo(b);
    if(b.tipo==="barras"){
      for(const f of b.filas){
        if(y-16<M)nueva();y-=15;
        texto(seguro(f.t,normal),M,normal,9,negro);
        const x=M+70,w=ancho-130;page.drawRectangle({x,y:y-2,width:w,height:10,color:rgb(.93,.95,.965)});
        const lleno=b.maximo?w*Math.max(0,f.v)/b.maximo:0;if(lleno>0)page.drawRectangle({x,y:y-2,width:lleno,height:10,color:azul});
        texto(f.txt,W-M-negrita.widthOfTextAtSize(f.txt,9),negrita,9,negro);
      }
      continue;
    }
    const suma=b.cols.reduce((t,c)=>t+c.w,0),anchos=b.cols.map(c=>c.w*ancho/suma);
    const fila=(vals,todoNegrita)=>{
      const celdas=vals.map((v,i)=>{const f=todoNegrita||b.cols[i].b?negrita:normal;return {f,l:partir(v,f,9,anchos[i]-5)};});
      const alto=Math.max(...celdas.map(c=>c.l.length))*11+4;
      if(y-alto<M)return false;
      let x=M;celdas.forEach((c,i)=>{c.l.forEach((t,k)=>page.drawText(t,{x:b.cols[i].n?x+anchos[i]-3-c.f.widthOfTextAtSize(t,9):x,y:y-11-k*11,size:9,font:c.f,color:negro}));x+=anchos[i];});
      y-=alto;page.drawLine({start:{x:M,y},end:{x:W-M,y},thickness:.5,color:linea});return true;
    };
    const cabecera=()=>fila(b.cols.map(c=>c.t),true);
    cabecera();
    for(const f of b.filas)if(!fila(f,false)){nueva();cabecera();fila(f,false);}
    if(b.total&&!fila(b.total,true)){nueva();cabecera();fila(b.total,true);}
  }
  return doc.save();
}
