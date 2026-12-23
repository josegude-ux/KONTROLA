// Plano de colocación de los palés, impreso con los listados de cada camión.
// 23/12/2026: Jose confirmó que cada camión lleva siempre la misma colocación, así que el plano depende
// solo de la matrícula y va dentro de la app (igual en todos los aparatos, sin tocar el servidor).
// El camión sin plano se imprime como siempre.
const escapar=v=>String(v??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
// Todo va en centímetros y a escala. Solo hay dos palés (confirmado por Jose el 23/12/2026):
export const TIPOS={
 americano:{largo:120,ancho:100,texto:"Americano 120 × 100",fondo:"#fff",tabla:"#777",borde:2.4},
 europeo:{largo:120,ancho:80,texto:"Europeo 120 × 80",fondo:"#d4d4d4",tabla:"#666",borde:2.4},
};
// «largo»: el lado de 120 va en el sentido de la marcha; «atravesado»: va de lado a lado del camión.
const americano={tipo:"americano",giro:"largo"},americanoAtravesado={tipo:"americano",giro:"atravesado"};
const europeo={tipo:"europeo",giro:"largo"},europeoAtravesado={tipo:"europeo",giro:"atravesado"};
const poner=(pale,...etiquetas)=>etiquetas.map(etiqueta=>({...pale,etiqueta}));
const SIN_NUMERO=[null,null,null];
// Cada plano: matrículas que lo usan y una o varias opciones de carga. Cada opción son dos filas, de la cabina a la
// puerta, con el camión visto desde arriba y la cabina a la izquierda. «caja»: medidas interiores [largo,ancho] en cm;
// sin ellas, el camión se dibuja justo alrededor de los palés. Con «imagen» se imprime esa imagen en vez del dibujo.
const IVECO_EUROCARGO_2024={nombre:"IVECO Eurocargo 2024",matriculas:["4463MGT","4528MGC","0357MLS"],caja:null,opciones:[
 {titulo:"Opción A",arriba:poner(americano,"P1","P2","P3","P4"),abajo:poner(americano,"P5","P6","P7","P8")},
 {titulo:"Opción B",arriba:[...poner(americano,"P1","P2","P3"),...poner(europeoAtravesado,"E2","E3")],
  abajo:[...poner(americano,"P4","P5","P6"),...poner(europeo,"E1")]},
]};
export const PLANOS=[
 {...IVECO_EUROCARGO_2024,imagen:"./assets/palets/iveco-eurocargo-2024.png"},
 {nombre:"4 americanos y 5 europeos",matriculas:[],caja:null,opciones:[{titulo:"",
  arriba:[...poner(americano,null),...poner(europeo,...SIN_NUMERO)],
  abajo:[...poner(europeoAtravesado,null,null),...poner(americanoAtravesado,...SIN_NUMERO)]}]},
];
const HOLGURA=5; // cm entre palés cuando no se conocen las medidas de la caja
export function colocar({arriba,abajo},caja=null){
 const medir=p=>{const {largo,ancho}=TIPOS[p.tipo];return p.giro==="largo"?{...p,w:largo,h:ancho}:{...p,w:ancho,h:largo};};
 // Los palés van pegados hacia la cabina; si la caja es justa, la holgura se reduce.
 const filas=[arriba,abajo].map(f=>{
  const fila=f.map(medir),suma=fila.reduce((t,p)=>t+p.w,0);
  const hueco=caja?Math.min(HOLGURA,Math.max(0,(caja[0]-suma)/(fila.length+1))):HOLGURA;
  let x=hueco;
  return fila.map(p=>{const q={...p,x};x+=p.w+hueco;return q;});
 });
 // El ancho que hace falta lo marcan los palés que quedan uno enfrente del otro.
 const enfrentados=filas[0].flatMap(a=>filas[1].filter(b=>a.x<b.x+b.w&&b.x<a.x+a.w).map(b=>a.h+b.h));
 const fondo=Math.max(...enfrentados,...filas.flat().map(p=>p.h));
 const ancho=caja?caja[1]:fondo+HOLGURA*3,lado=Math.min(HOLGURA,Math.max(0,(ancho-fondo)/3));
 const fines=filas.map(f=>f.map(p=>p.x+p.w)),largo=caja?caja[0]:Math.max(...fines.flat())+HOLGURA;
 // Barras de separación: donde las dos filas cortan a la vez y sigue habiendo palés detrás.
 const barras=fines[0].filter(x=>fines[1].includes(x)&&x<Math.max(...fines.flat())).map(x=>x+HOLGURA/2);
 return {largo,ancho,barras,pales:filas.flatMap((f,i)=>f.map(p=>({...p,y:i?ancho-lado-p.h:lado})))};
}
export const normalizarMatricula=v=>String(v??"").toUpperCase().replace(/[^A-Z0-9]/g,"");
export function planoDe(matricula,planos=PLANOS){
 const clave=normalizarMatricula(matricula);
 return clave?planos.find(p=>p.matriculas.some(m=>normalizarMatricula(m)===clave))||null:null;
}
function dibujarPale({tipo,giro,x,y,w,h,etiqueta}){
 const c=TIPOS[tipo];
 let s=`<rect class="pale" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${c.fondo}" stroke="#111" stroke-width="${c.borde}"/>`;
 for(let i=1;i<5;i++){
  const [x1,y1,x2,y2]=giro==="atravesado"?[x+w*i/5,y,x+w*i/5,y+h]:[x,y+h*i/5,x+w,y+h*i/5];
  s+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c.tabla}" stroke-width="1.2"/>`;
 }
 if(!etiqueta)return s;
 const cx=x+w/2,cy=y+h/2;
 return s+`<rect x="${cx-30}" y="${cy-21}" width="60" height="42" rx="5" fill="#fff" stroke="#111" stroke-width="1.6"/><text x="${cx}" y="${cy+13}" text-anchor="middle" font-size="36" font-weight="900">${escapar(etiqueta)}</text>`;
}
function dibujarCamion({ancho,barras,pales},largo){
 const m=ancho/2,cab=-125;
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
  barras.map(x=>`<rect x="${x-1.5}" y="0" width="3" height="${ancho}" fill="#111"/>`).join("")+
  pales.map(dibujarPale).join("")+"</svg>";
}
const ESTILO=`<style>.plano-palets{box-sizing:border-box;width:277mm;max-width:100%;color:#111;background:#fff;font-family:Arial,sans-serif;overflow:hidden}
.plano-datos{display:grid;grid-template-columns:1.1fr 1.4fr 1.7fr .5fr;border:3px solid #111}.plano-datos>div{padding:2mm 3mm;border-left:2px solid #111;min-width:0}.plano-datos>div:first-child{border-left:0}
.plano-datos small{display:block;font-size:10pt;font-weight:700}.plano-datos b{display:block;font-size:24pt;line-height:1.1;overflow-wrap:anywhere}.plano-datos b.largo{font-size:14pt}
.plano-palets svg{display:block;width:100%;max-height:115mm}.plano-palets img{display:block;width:100%;max-height:150mm;object-fit:contain;margin-top:4mm}
.plano-opcion{display:grid;grid-template-columns:62mm 1fr;align-items:center;gap:4mm;border:2px solid #111;border-radius:4mm;padding:2mm 4mm;margin-top:3mm}.plano-opcion svg{max-height:67mm}
.plano-opcion h2{font-size:22pt;margin:0 0 3mm}.plano-opcion p{font-size:15pt;font-weight:700;margin:0 0 2mm}
.plano-leyenda{text-align:center;font-size:14pt;font-weight:700;margin-top:3mm}.plano-leyenda span{margin:0 6mm;white-space:nowrap}.plano-leyenda i{display:inline-block;width:9mm;height:6mm;border:solid #111;vertical-align:middle;margin-right:3mm}
@media print{.plano-palets{page:cold;max-width:none;height:185mm;break-before:page;break-after:page;break-inside:avoid}}</style>`;
// Una hoja por camión y día, aunque lleve varias cargas. Devuelve "" si el camión no tiene plano.
export function hojaPlanoPalets({matricula,repartidores=[],cargas=[]},planos=PLANOS){
 const plano=planoDe(matricula,planos);
 if(!plano)return "";
 const unicos=lista=>[...new Set(lista.map(v=>String(v??"").trim()).filter(Boolean))];
 const dato=(titulo,texto,largo=16)=>`<div><small>${titulo}</small><b${texto.length>largo?' class="largo"':""}>${escapar(texto)}</b></div>`;
 const opciones=plano.opciones.map(o=>{const pales=[...o.arriba,...o.abajo];return {...o,...colocar(o,plano.caja),
  cuenta:Object.keys(TIPOS).map(tipo=>[tipo,pales.filter(p=>p.tipo===tipo).length]).filter(([,n])=>n)};});
 const largo=Math.max(...opciones.map(o=>o.largo)); // Es el mismo camión en todas sus opciones.
 const tipos=Object.keys(TIPOS).filter(t=>opciones.some(o=>o.cuenta.some(([tipo])=>tipo===t)));
 const leyenda=tipos.map(t=>`<span><i style="background:${TIPOS[t].fondo};border-width:3px"></i>${TIPOS[t].texto}</span>`).join("");
 const nombres={americano:["americano","americanos"],europeo:["europeo","europeos"]};
 const dibujo=plano.imagen?`<img src="${escapar(plano.imagen)}" alt="Colocación de los palés">`:
  opciones.map(o=>`<section class="plano-opcion"><div>${o.titulo?`<h2>${escapar(o.titulo)}</h2>`:""}${o.cuenta.map(([t,n])=>`<p>${n} ${nombres[t][n===1?0:1]}</p>`).join("")}</div>${dibujarCamion(o,largo)}</section>`).join("")+
  `<div class="plano-leyenda">${leyenda}</div>`;
 const codigos=unicos(cargas);
 return ESTILO+`<article class="plano-palets"><div class="plano-datos">`+
  dato("MATRÍCULA",normalizarMatricula(matricula))+dato("REPARTIDOR",unicos(repartidores).join(" / ")||"—")+
  dato(codigos.length>1?"CARGAS":"CARGA",codigos.join(", ")||"—")+dato("PALÉS",[...new Set(opciones.map(o=>o.pales.length))].join(" o "))+
  `</div>`+dibujo+
  `</article><div class="batch-reverso"></div>`;
}
