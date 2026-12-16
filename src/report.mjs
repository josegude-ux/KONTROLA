import {ordenarLineasPasillo} from "./logic.mjs";
import {destinoAcreditado} from "./visura-print-r7-core.mjs";
import {apodosEquipo} from "./apodos-repartidores.mjs";
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[char]));
const fold=value=>String(value??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es-ES");
const number=value=>Number(value).toLocaleString("es-ES",{maximumFractionDigits:3});

export function filterProducts(products=[],query=""){
  const needle=fold(query).trim();
  if(!needle)return [...products];
  return products.filter(product=>[product.sku,product.location,product.description,product.unit].some(value=>fold(value).includes(needle)));
}

// Mismo criterio de totalización que la hoja por pasillos: separar formatos.
export function desglosarBultos(products=[]){
  if(!Array.isArray(products))return [];
  const units=new Map();
  for(const product of products){
    const qty=Number(product?.qty);
    if(!Number.isFinite(qty)||qty<=0)continue;
    const unit=String(product.unit||"SIN UNIDAD").trim().toUpperCase()||"SIN UNIDAD";
    units.set(unit,(units.get(unit)||0)+qty);
  }
  return [...units.entries()].sort((a,b)=>a[0].localeCompare(b[0],"es"))
    .map(([unidad,cantidad])=>({unidad,cantidad}));
}

// El total visible procede del mismo desglose; null significa sin datos verificables.
export function totalBultosDelDesglose(desglose=[]){
  if(!Array.isArray(desglose)||!desglose.length)return null;
  if(desglose.some(item=>!Number.isFinite(Number(item?.cantidad))||Number(item.cantidad)<0))return null;
  return desglose.reduce((total,item)=>total+Number(item.cantidad),0);
}

export function buildPreparationReport(load,{informativoCor2=false}={}){
  const products=load.productos||load.products||[];
  const warehouse=load.almacen||load.warehouse||"PENDIENTE DE CLASIFICAR";
  const weight=load.peso_kg??load.weight??null;
  const destination=destinoAcreditado(load);
  const observations=String(load.observaciones??load.observations??"").trim().slice(0,300);
  const grouped=new Map();
  for(const product of products){
    if(Number(product.qty)<=0)continue;
    const location=String(product.location||"").toUpperCase();
    const aisle=location==="ZFRIO"?"FRÍO":location?location[0]:"SIN UBICACIÓN";
    if(!grouped.has(aisle))grouped.set(aisle,[]);
    grouped.get(aisle).push(product);
  }
  const sortAisle=s=>s==="SIN UBICACIÓN"?"ZZZ":s==="FRÍO"?"ZZY":s;
  const sections=[...grouped.entries()].sort((a,b)=>sortAisle(a[0]).localeCompare(sortAisle(b[0]),"es")).map(([aisle,rawLines])=>{
    const lines=ordenarLineasPasillo(rawLines);
    // El resumen por pasillo y las tarjetas comparten el desglose por formato.
    const totals=desglosarBultos(lines)
      .map(({unidad,cantidad})=>number(cantidad)+" "+escapeHtml(unidad)).join(" · ");
    return `
    <section class="report-aisle">
      <h2>Pasillo ${escapeHtml(aisle)}</h2>
      <table><thead><tr><th>Ubicación</th><th>Referencia</th><th>Descripción</th><th>Cantidad</th><th>Unidad</th></tr></thead>
      <tbody>${lines.map(product=>`<tr><td>${escapeHtml(product.location||"SIN UBICACIÓN")}</td><td>${escapeHtml(product.sku)}</td><td>${escapeHtml(product.description)}</td><td class="number">${number(product.qty)}</td><td>${escapeHtml(product.unit)}</td></tr>`).join("")}</tbody><tfoot><tr class="report-aisle-total"><th colspan="5" scope="row">TOTAL PASILLO ${escapeHtml(aisle)} · ${lines.length} referencia(s) · ${totals}</th></tr></tfoot></table>
    </section>`;
  }).join("");
  return `<article class="preparation-report">
    <header><h1>${informativoCor2?"HOJA DETALLE COR2 · SOLO INFORMATIVA":"HOJA DE PREPARACIÓN POR PASILLOS"}</h1><p>${informativoCor2?"COR2 no se prepara ni se procesa en VISURA PREPARA":"KONTROLA · Exclusivamente mercancía procesada"}</p></header>
    <dl>
      <div><dt>Carga</dt><dd>${escapeHtml(load.codigo||load.id)}</dd></div>
      <div><dt>Almacén</dt><dd>${escapeHtml(warehouse)}</dd></div>
      <div><dt>Fecha</dt><dd>${escapeHtml(load.fecha||load.date||"—")}</dd></div>
      <div><dt>Matrícula</dt><dd>${escapeHtml(load.matricula||load.plate||"—")}</dd></div>
      <div><dt>Ruta</dt><dd>${escapeHtml(load.ruta||load.route||"—")}</dd></div>
      ${destination?`<div><dt>Destino</dt><dd>${escapeHtml(destination)}</dd></div>`:""}
      ${observations?`<div><dt>Observaciones PDF</dt><dd>${escapeHtml(observations)}</dd></div>`:""}
      <div><dt>Repartidor</dt><dd>${escapeHtml(apodosEquipo(load.repartidor||load.driver)||"—")}</dd></div>
      <div><dt>Peso</dt><dd>${weight===null?"—":number(weight)+" kg"}</dd></div>
      <div><dt>Referencias</dt><dd>${escapeHtml(load.referencias??load.refs??products.length)}</dd></div>
    </dl>
    ${sections||"<p>Sin líneas de mercancía.</p>"}
    <footer>${informativoCor2?"Detalle independiente de COR2: no enviar a preparación ni registrar picking.":"Generado por KONTROLA. El picking se registra en Business Central."}</footer>
  </article>`;
}
