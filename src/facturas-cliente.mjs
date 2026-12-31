// Clientes de cada artículo en «Consulta de artículos» (Jose, 30/12/2026), a partir del PDF de facturas
// y albaranes de cada carga («LPxx-xxxxx DOC»). Solo se guardan cliente, dirección de entrega, teléfono, artículos y cantidades:
// nunca NIF, precios, formas de pago ni firmas. Los envases no son mercancía y no cuentan.
const limpiar=t=>String(t??"").replace(/\s+/g," ").trim();
const redondear=n=>Math.round(n*1000)/1000;
const RE_CARGA=/^[A-Z]{1,4}\d{2}-\d{3,8}$/;

function numeroEs(t){
  const s=limpiar(t);
  return /^-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/.test(s)?Number(s.replace(/\./g,"").replace(",",".")):null;
}

// Dirección de entrega: calle y población, sin provincia, país ni persona de contacto. El contacto va a
// veces entre el nombre y la calle; se quita si es una línea sin números ni tipo de vía o lleva un móvil.
const RE_VIA=/^(?:C\/|CL\b|CALLE|R[UÚ]A|AVD?A?\b|AVENIDA|PLA?Z?A\b|PRAZA|PASEO|RONDA|LUGAR|LG\b|LG\/|URB|TRAV|C?R?TRA|CARRETERA|MERCADO|POL|PARROQUIA|CC\b|CENTRO)/i;
function direccionDe(textos,nombre){
  const cp=textos.findIndex(t=>/^\d{5}\s+\S/.test(t));
  if(cp<0)return textos.filter(t=>!/^(?:ESPAÑA|(?:LA |A )?CORUÑA)$/i.test(t)).join(", ");
  const calle=textos.slice(0,cp).filter(t=>t!==nombre);
  if(calle.length>1&&(/\d{9}/.test(calle[0])||!/\d/.test(calle[0])&&!RE_VIA.test(calle[0])))calle.shift();
  return [...calle,textos[cp]].join(", ");
}

// Lee una copia del documento. Cada página trae la factura dos veces, una al lado de la otra.
function leerCopia(items,x0){
  const uno=re=>items.find(i=>re.test(limpiar(i.text)));
  const debajo=re=>{const t=uno(re);return t?limpiar(items.filter(i=>Math.abs(i.x-t.x)<=4&&i.y>t.y+4&&i.y<t.y+20).sort((a,b)=>a.y-b.y)[0]?.text):"";};
  const cab=uno(/^C[oó]digo$/i),cant=uno(/^Cant\.?$/i),precio=uno(/^Precio/i),desc=uno(/^Descripci[oó]n$/i);
  const tipo=uno(/^(?:FACTURA|ALBAR[AÁ]N|ABONO)[^:]*:/i),entrega=uno(/Cliente:\s*CLI\d+/i),fecha=uno(/^\d{2}\/\d{2}\/\d{4}$/);
  const carga=debajo(/^Carga$/i).toUpperCase(),pagina=Number(limpiar(uno(/^P[aá]g\.\s*\d+$/i)?.text).match(/\d+/)?.[0]);
  const numero=tipo?limpiar(items.filter(i=>Math.abs(i.y-tipo.y)<=2&&i.x>=tipo.x).sort((a,b)=>a.x-b.x).map(i=>i.text).join(" ")).match(/\b[A-Z]{1,5}(?:\d{2}-\d+| \d{5,})\b/)?.[0]:"";
  // La última página puede traer solo los totales, sin la tabla de artículos.
  const sinTabla=!cab&&!cant&&!precio&&!desc;
  if(!tipo||!sinTabla&&(!cab||!cant||!precio||!desc))return null;
  const problemas=[];
  if(!RE_CARGA.test(carga))problemas.push("no se lee el número de carga");
  if(!numero||!pagina||!fecha)problemas.push("no se lee la cabecera de una factura");
  const codigo=limpiar(entrega?.text).match(/CLI\d+/i)?.[0]?.toUpperCase()||"";
  // Bajo «Dirección entrega»: nombre del local, contacto, dirección y, al final, el teléfono.
  const bloque=entrega?items.filter(i=>limpiar(i.text)&&i.x>=entrega.x-6&&i.y>entrega.y+4&&i.y<entrega.y+68).sort((a,b)=>a.y-b.y||a.x-b.x):[];
  const nombre=limpiar(bloque[0]?.text);
  const esTelefono=i=>/^\+?[\d .]{8,18}$/.test(limpiar(i.text));
  const telefono=limpiar(bloque.filter(esTelefono).at(-1)?.text);
  const direccion=direccionDe(bloque.slice(1).filter(i=>!esTelefono(i)).map(i=>limpiar(i.text)),nombre);
  if(!codigo||!nombre)problemas.push("no se lee el cliente de "+(numero||"una factura"));
  const pie=items.filter(i=>i.y>(cab?.y??entrega?.y??0)&&/^ABONOS \/ CARGOS$|^CLA$|^Base Im/i.test(limpiar(i.text))).sort((a,b)=>a.y-b.y)[0];
  if(sinTabla&&!pie)problemas.push("no se lee la tabla de artículos de "+(numero||"una factura"));
  const zona=sinTabla?[]:items.filter(i=>i.y>cab.y+4&&i.y<(pie?pie.y-4:Infinity)&&limpiar(i.text));
  const filas=zona.filter(i=>i.x<x0+30&&/^(?:PRD\d{5,}|\d{3,12})$/i.test(limpiar(i.text))).sort((a,b)=>a.y-b.y);
  const lineas=[];
  filas.forEach((f,n)=>{
    const s=limpiar(f.text).toUpperCase(),hasta=(filas[n+1]?.y??f.y+22)-3;
    // La descripción puede seguir en la línea de abajo.
    const d=limpiar(zona.filter(i=>i.x>f.x+30&&i.x<cant.x-12&&i.y>=f.y-3&&i.y<hasta).sort((a,b)=>a.y-b.y||a.x-b.x).map(i=>i.text).join(" "));
    const q=numeroEs(zona.find(i=>Math.abs(i.y-f.y)<=3&&i.x>=cant.x-12&&i.x<precio.x)?.text);
    if(q===null){problemas.push("no se lee la cantidad de "+s);return;}
    if(/^ENVASES?\b/i.test(d)||!q)return;
    // Los albaranes por cuenta de otro proveedor (código sin PRD) cuentan unidades sueltas, no cajas.
    const caja=/^\d/.test(s)?Number(d.match(/\b(?:CAJA|PACK) (\d{1,3})U\b/i)?.[1]):0;
    if(caja>1&&q%caja){problemas.push("la cantidad de "+d+" no da cajas completas");return;}
    lineas.push({s,d:d.slice(0,300),q:caja>1?q/caja:q});
  });
  return {carga,numero,pagina,fecha:limpiar(fecha?.text).split("/").reverse().join("-"),matricula:debajo(/^Matr[ií]cula$/i),
    codigo,nombre:nombre.slice(0,200),direccion:direccion.slice(0,200),telefono:telefono.slice(0,30),lineas,problemas,fin:!!pie};
}

// Páginas de uno o varios PDF → páginas de factura leídas, sin repetir ninguna.
export function leerFacturas(pages){
  const vistas=new Map();
  for(const page of pages||[]){
    const items=(page?.items||[]).filter(i=>limpiar(i?.text));
    const titulo=re=>items.filter(i=>re.test(limpiar(i.text)));
    const cabeceras=titulo(/^C[oó]digo$/i),inicios=(cabeceras.length?cabeceras:titulo(/^Carga$/i)).map(i=>i.x).sort((a,b)=>a-b);
    inicios.forEach((x,n)=>{
      const hoja=leerCopia(items.filter(i=>i.x>=x-6&&i.x<(inicios[n+1]??Infinity)-6),x);
      if(!hoja)return;
      const clave=[hoja.carga,hoja.numero,hoja.codigo,hoja.pagina].join("|");
      if(!vistas.has(clave))vistas.set(clave,hoja);
    });
  }
  return [...vistas.values()];
}

// El mismo artículo puede venir con el código del proveedor y con el nuestro: vale el nuestro.
function unirCodigos(c){
  const nuestro=new Map(c.lineas.filter(l=>/^PRD/.test(l.s)).map(l=>[l.d,l.s])),lineas=[];
  for(const l of c.lineas){
    const s=/^PRD/.test(l.s)?l.s:nuestro.get(l.d)||l.s,x=lineas.find(y=>y.c===l.c&&y.s===s);
    if(x){x.q=redondear(x.q+l.q);x.a=redondear(x.a+l.a);}else lineas.push({...l,s});
  }
  c.lineas=lineas;
}

// Junta las páginas por carga. Con problemas no se guarda: mejor avisar que enseñar datos a medias.
export function agruparPorCarga(hojas){
  const cargas=new Map();
  const unicas=new Map((hojas||[]).map(h=>[[h.carga,h.numero,h.codigo,h.pagina].join("|"),h]));
  for(const h of unicas.values()){
    if(!cargas.has(h.carga))cargas.set(h.carga,{codigo:h.carga,fecha:h.fecha,docs:new Map(),clientes:[],lineas:[],problemas:[]});
    const c=cargas.get(h.carga),doc=h.numero+"|"+h.codigo;
    c.problemas.push(...h.problemas);
    if(h.fecha>c.fecha)c.fecha=h.fecha;
    if(!c.docs.has(doc))c.docs.set(doc,{numero:h.numero,paginas:new Set(),fin:false});
    const d=c.docs.get(doc);d.paginas.add(h.pagina);d.fin||=h.fin;
    let n=c.clientes.findIndex(x=>x.codigo===h.codigo);
    if(n<0)n=c.clientes.push({codigo:h.codigo,nombre:h.nombre,direccion:h.direccion,telefono:h.telefono})-1;
    for(const l of h.lineas){
      let x=c.lineas.find(y=>y.c===n&&y.s===l.s);
      if(!x){x={c:n,s:l.s,d:l.d,q:0,a:0};c.lineas.push(x);}
      if(l.q>0)x.q=redondear(x.q+l.q);else x.a=redondear(x.a-l.q);
    }
  }
  return [...cargas.values()].map(({docs,...c})=>{
    unirCodigos(c);
    for(const d of docs.values())if(!d.fin||Math.max(...d.paginas)!==d.paginas.size)c.problemas.push("faltan páginas de "+d.numero);
    if(!c.lineas.length&&!c.problemas.length)c.problemas.push("no trae mercancía");
    return {...c,documentos:docs.size,problemas:[...new Set(c.problemas)]};
  });
}

export const SIN_ACTIVAR="falta activar esta función en el servidor";
const mensaje=e=>/could not find the function|PGRST202|does not exist/i.test(String(e?.message||e)+String(e?.code||""))?SIN_ACTIVAR:
  /failed to fetch|network|load failed/i.test(String(e?.message||e))?"no hay conexión":String(e?.message||e);

// Sube los PDF elegidos. Devuelve {texto,error} para la pantalla. confirmar(texto) pregunta antes de
// cambiar una carga por un PDF con menos facturas que el que ya estaba guardado.
export async function subirFacturas({client,almacen,archivos,leerPaginas,confirmar,progreso=()=>{}}){
  const hojas=[],ajenos=[],fallidos=[],guardadas=[],iguales=[];
  for(const [i,f] of archivos.entries()){
    progreso("Leyendo "+(i+1)+" de "+archivos.length+": "+f.name+"…");
    try{const h=leerFacturas(await leerPaginas(f));if(h.length)hojas.push(...h);else ajenos.push(f.name);}
    catch{fallidos.push(f.name+" (no se pudo abrir)");}
  }
  for(const c of agruparPorCarga(hojas)){
    const nombre=c.codigo||"PDF sin número de carga";
    if(c.problemas.length){fallidos.push(nombre+" ("+c.problemas[0]+")");continue;}
    progreso("Guardando "+nombre+"…");
    const {problemas,...carga}=c;
    const enviar=async forzar=>{
      const {data,error}=await client.rpc("visura_pedidos_guardar",{p_almacen:almacen,p_carga:carga,p_forzar:forzar});
      if(error)throw error;return data;
    };
    try{
      let r=await enviar(false);
      if(r==="menos"){
        if(!confirmar("La carga "+nombre+" ya estaba guardada con más facturas que este PDF. ¿Cambiarla por este PDF?")){iguales.push(nombre);continue;}
        r=await enviar(true);
      }
      guardadas.push(nombre+" ("+c.clientes.length+(c.clientes.length===1?" cliente)":" clientes)"));
    }catch(e){fallidos.push(nombre+" ("+mensaje(e)+")");}
  }
  const partes=[];
  if(guardadas.length)partes.push("Guardado: "+guardadas.join(", "));
  if(iguales.length)partes.push("Sin cambios: "+iguales.join(", "));
  if(ajenos.length)partes.push("No es el PDF de facturas: "+ajenos.join(", "));
  if(fallidos.length)partes.push("NO guardado: "+fallidos.join(", "));
  return {texto:partes.join(" · "),error:!!(ajenos.length||fallidos.length),guardadas:guardadas.length};
}

// Clientes de los artículos que se ven en pantalla: Map «carga» → Map «artículo» → [{n,t,q,a}].
// Una carga que no está en el Map no tiene su PDF subido.
export async function consultarClientes({client,almacen,filas}){
  const unicos=campo=>[...new Set(filas.map(f=>f[campo]).filter(Boolean))];
  const {data,error}=await client.rpc("visura_facturas_consultar",{p_almacen:almacen,p_codigos:unicos("carga"),p_skus:unicos("sku")});
  if(error)throw Error(mensaje(error));
  return new Map((data||[]).map(c=>{
    const porSku=new Map();
    for(const l of c.clientes||[]){if(!porSku.has(l.s))porSku.set(l.s,[]);porSku.get(l.s).push(l);}
    return [c.codigo,porSku];
  }));
}

const num=n=>Number(n).toLocaleString("es-ES",{maximumFractionDigits:3});
// Lo que se escribe bajo cada resultado. enHoja = cantidad total del artículo en la hoja de carga.
export function textoClientes(clientes,enHoja,unidad=""){
  if(!clientes)return {aviso:"Clientes: falta subir el PDF de facturas de esta carga.",lineas:[]};
  const lineas=[],u=unidad?" "+unidad:"";let total=0;
  for(const c of [...clientes].sort((a,b)=>b.q-a.q||a.n.localeCompare(b.n,"es"))){
    total=redondear(total+Number(c.q||0));
    const partes=[];if(c.q>0)partes.push(num(c.q)+u);if(c.a>0)partes.push("abono de "+num(c.a));
    lineas.push({nombre:c.n,cantidad:partes.join(" · "),telefono:c.t||""});
  }
  const aviso=!lineas.length?"Ningún cliente tiene este artículo en las facturas de la carga.":
    enHoja!=null&&Math.abs(total-enHoja)>0.0015?"No cuadra: la hoja de carga lleva "+num(enHoja)+u+" y las facturas suman "+num(total)+".":"";
  return {aviso,lineas};
}
