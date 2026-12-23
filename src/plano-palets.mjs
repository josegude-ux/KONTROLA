// Plano de colocación de los palés, impreso con los listados de cada camión.
// 23/12/2026: Jose confirmó que cada camión lleva siempre la misma colocación, así que el plano depende
// solo de la matrícula y va dentro de la app (igual en todos los aparatos, sin tocar el servidor).
// El camión sin plano se imprime como siempre.
const escapar=v=>String(v??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
// Todo va en centímetros y a escala. Solo hay dos palés (confirmado por Jose el 23/12/2026):
export const TIPOS={
 americano:{largo:120,ancho:100,texto:"Americano 120 × 100",fondo:"#b9762f",tabla:"#5b3510",borde:2.4},
 europeo:{largo:120,ancho:80,texto:"Europeo 120 × 80",fondo:"#f3d9a8",tabla:"#8a6a35",borde:1.4},
};
// «largo»: el lado de 120 va en el sentido de la marcha; «atravesado»: va de lado a lado del camión.
const americano={tipo:"americano",giro:"largo"},americanoAtravesado={tipo:"americano",giro:"atravesado"};
const europeo={tipo:"europeo",giro:"largo"},europeoAtravesado={tipo:"europeo",giro:"atravesado"};
// Cada plano: matrículas que lo usan y sus dos filas, de la cabina a la puerta, con el camión visto desde arriba
// y la cabina a la izquierda. «caja» son las medidas interiores [largo,ancho] en cm; sin ellas, el camión se dibuja
// justo alrededor de los palés. Con «numerados» se numera primero la fila de arriba y luego la de abajo.
export const PLANOS=[
 {nombre:"8 americanos",matriculas:[],numerados:true,caja:null,
  arriba:[americano,americano,americano,americano],abajo:[americano,americano,americano,americano]},
 {nombre:"4 americanos y 5 europeos",matriculas:[],numerados:false,caja:null,
  arriba:[americano,europeo,europeo,europeo],
  abajo:[europeoAtravesado,europeoAtravesado,americanoAtravesado,americanoAtravesado,americanoAtravesado]},
];
const HOLGURA=5; // cm entre palés cuando no se conocen las medidas de la caja
export function colocar({arriba,abajo,caja}){
 const medir=p=>{const {largo,ancho}=TIPOS[p.tipo];return p.giro==="largo"?{...p,w:largo,h:ancho}:{...p,w:ancho,h:largo};};
 const filas=[arriba,abajo].map(f=>f.map(medir)),suma=f=>f.reduce((t,p)=>t+p.w,0),alto=f=>Math.max(0,...f.map(p=>p.h));
 const [largo,ancho]=caja||[Math.max(...filas.map(f=>suma(f)+HOLGURA*(f.length+1))),alto(filas[0])+alto(filas[1])+HOLGURA*3];
 const pales=filas.flatMap((fila,i)=>{
  // Los huecos se reparten por igual, sin pasar de la holgura: los palés van pegados hacia la cabina.
  const hueco=Math.min(HOLGURA,Math.max(0,(largo-suma(fila))/(fila.length+1))),lado=Math.min(HOLGURA,Math.max(0,(ancho-alto(filas[0])-alto(filas[1]))/3));
  let x=hueco;
  return fila.map(p=>{const q={...p,x,y:i?ancho-lado-p.h:lado};x+=p.w+hueco;return q;});
 });
 return {largo,ancho,pales};
}
export const normalizarMatricula=v=>String(v??"").toUpperCase().replace(/[^A-Z0-9]/g,"");
export function planoDe(matricula,planos=PLANOS){
 const clave=normalizarMatricula(matricula);
 return clave?planos.find(p=>p.matriculas.some(m=>normalizarMatricula(m)===clave))||null:null;
}
function dibujarPale({tipo,giro,x,y,w,h},numero){
 const c=TIPOS[tipo];
 let s=`<rect class="pale" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${c.fondo}" stroke="#111" stroke-width="${c.borde}"/>`;
 for(let i=1;i<5;i++){
  const [x1,y1,x2,y2]=giro==="atravesado"?[x+w*i/5,y,x+w*i/5,y+h]:[x,y+h*i/5,x+w,y+h*i/5];
  s+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c.tabla}" stroke-width="1.2"/>`;
 }
 if(!numero)return s;
 const cx=x+w/2,cy=y+h/2;
 return s+`<rect x="${cx-23}" y="${cy-23}" width="46" height="46" rx="5" fill="#fff" stroke="#111" stroke-width="1.6"/><text x="${cx}" y="${cy+13}" text-anchor="middle" font-size="36" font-weight="900">${numero}</text>`;
}
function dibujarCamion(plano){
 const {largo,ancho,pales}=colocar(plano),m=ancho/2,cab=-125;
 // La misma escala en todas las hojas; solo un camión más largo de lo normal la reduce.
 const total=Math.max(690,largo+165),margen=(total-largo-165)/2;
 return `<svg viewBox="${cab-10-margen} -12 ${total} ${ancho+24}" font-family="Arial,sans-serif" role="img" aria-label="Camión visto desde arriba">`+
  `<rect x="-20" y="${m-60}" width="22" height="120" fill="#444"/>`+
  `<path d="M-14 12 H${cab+30} Q${cab+6} 16 ${cab+3} ${m} Q${cab+6} ${ancho-16} ${cab+30} ${ancho-12} H-14 Z" fill="#fff" stroke="#111" stroke-width="2.4"/>`+
  `<path d="M${cab+37} 18 Q${cab+16} ${m} ${cab+37} ${ancho-18} L${cab+52} ${ancho-28} Q${cab+37} ${m} ${cab+52} 28 Z" fill="#33484b"/>`+
  [-9,ancho-9].map(y=>`<rect x="${cab+38}" y="${y}" width="12" height="18" rx="3" fill="#111"/>`).join("")+
  `<text transform="translate(-36 ${m}) rotate(-90)" text-anchor="middle" font-size="19" font-weight="900">CABINA</text>`+
  `<rect x="-2.5" y="-2.5" width="${largo+5}" height="${ancho+5}" fill="#fff" stroke="#111" stroke-width="5"/>`+
  `<text transform="translate(${largo+20} ${m}) rotate(-90)" text-anchor="middle" font-size="14" font-weight="900">PUERTA</text>`+
  pales.map((p,i)=>dibujarPale(p,plano.numerados?i+1:0)).join("")+"</svg>";
}
const ESTILO=`<style>.plano-palets{box-sizing:border-box;width:277mm;max-width:100%;color:#111;background:#fff;font-family:Arial,sans-serif;overflow:hidden}
.plano-datos{display:grid;grid-template-columns:1.1fr 1.4fr 1.7fr .5fr;border:3px solid #111}.plano-datos>div{padding:2mm 3mm;border-left:2px solid #111;min-width:0}.plano-datos>div:first-child{border-left:0}
.plano-datos small{display:block;font-size:10pt;font-weight:700}.plano-datos b{display:block;font-size:24pt;line-height:1.1;overflow-wrap:anywhere}.plano-datos b.largo{font-size:14pt}
.plano-palets h1{font-size:19pt;text-align:center;margin:3mm 0 1mm}.plano-palets svg{display:block;width:100%;max-height:115mm}
.plano-leyenda{text-align:center;font-size:16pt;font-weight:700;margin-top:3mm}.plano-leyenda span{margin:0 6mm;white-space:nowrap}.plano-leyenda i{display:inline-block;width:9mm;height:6mm;border:solid #111;vertical-align:middle;margin-right:3mm}
@media print{.plano-palets{page:cold;max-width:none;height:185mm;break-before:page;break-after:page;break-inside:avoid}}</style>`;
// Una hoja por camión y día, aunque lleve varias cargas. Devuelve "" si el camión no tiene plano.
export function hojaPlanoPalets({matricula,repartidores=[],cargas=[]},planos=PLANOS){
 const plano=planoDe(matricula,planos);
 if(!plano)return "";
 const unicos=lista=>[...new Set(lista.map(v=>String(v??"").trim()).filter(Boolean))];
 const dato=(titulo,texto,largo=16)=>`<div><small>${titulo}</small><b${texto.length>largo?' class="largo"':""}>${escapar(texto)}</b></div>`;
 const pales=[...plano.arriba,...plano.abajo];
 const leyenda=Object.entries(TIPOS).map(([tipo,t])=>[t,pales.filter(p=>p.tipo===tipo).length]).filter(([,n])=>n)
  .map(([t,n])=>`<span><i style="background:${t.fondo};border-width:${t.borde>2?3:1.5}px"></i>${n} × ${t.texto}</span>`).join("");
 const codigos=unicos(cargas);
 return ESTILO+`<article class="plano-palets"><div class="plano-datos">`+
  dato("MATRÍCULA",normalizarMatricula(matricula))+dato("REPARTIDOR",unicos(repartidores).join(" / ")||"—")+
  dato(codigos.length>1?"CARGAS":"CARGA",codigos.join(", ")||"—")+dato("PALÉS",String(pales.length))+
  `</div><h1>COLOCACIÓN DE LOS PALÉS</h1>`+dibujarCamion(plano)+
  `<div class="plano-leyenda">${leyenda}</div>`+
  `</article><div class="batch-reverso"></div>`;
}
