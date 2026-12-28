// Colocación de los palés de cada camión, impresa en el hueco libre del «Listado de preparación por pasillos».
// Decidido por Jose el 23/12/2026: imagen fija por matrícula y sin aumentar las páginas que ya se imprimen.
// Va dentro de la app, así que es igual en todos los aparatos. El camión sin imagen se imprime como siempre.
export const PLANOS=[
 {camion:"Camión de 8 palés",matriculas:["4463MGT","4528MGC","0357MLS"],imagen:"./assets/palets/iveco-eurocargo-2024.png",ancho:1774,alto:892},
 {camion:"VW Crafter 35 L4H3",matriculas:["5597LHM"],imagen:"./assets/palets/vw-crafter-5597lhm.png",ancho:1774,alto:892},
 {camion:"Mitsubishi Canter",matriculas:["6728FXK"],imagen:"./assets/palets/mitsubishi-canter-6728fxk.png",ancho:1774,alto:638},
 {camion:"Citroën Jumper L2H2",matriculas:["9548MHK"],imagen:"./assets/palets/citroen-jumper-l2h2-9548mhk.png",ancho:1774,alto:638},
 {camion:"Camión",matriculas:["5346FNP","4654FRW","9228FKG"],imagen:"./assets/palets/camion-5346fnp.png",ancho:1774,alto:638},
 {camion:"Camión",matriculas:["2554JRM"],imagen:"./assets/palets/camion-2554jrm.png",ancho:1774,alto:638},
 {camion:"Camión de 8 palés",matriculas:["4863JPP","C4161BN"],imagen:"./assets/palets/camion-de-8-pales-4863jpp.png",ancho:1774,alto:619},
 {camion:"Camión",matriculas:["7678JSF"],imagen:"./assets/palets/camion-7678jsf.png",ancho:1774,alto:638},
];
export const normalizarMatricula=v=>String(v??"").toUpperCase().replace(/[^A-Z0-9]/g,"");
export function planoDe(matricula){
 const clave=normalizarMatricula(matricula);
 return PLANOS.find(p=>p.matriculas.includes(clave))||null;
}
export function planoHTML(matricula){
 const p=planoDe(matricula);
 return p?`<img class="plano-palets" src="${p.imagen}" width="${p.ancho}" height="${p.alto}" alt="Colocación de los palés · ${p.camion}" style="display:block;width:100%;height:auto;margin:4mm auto 0">`:"";
}
// Folio A4 con 11 mm de margen: 188 × 275 mm. Se cuenta con 265 por si la impresora deja algo menos.
export const ANCHO_MM=188,ALTO_MM=265,SEPARACION_MM=4,MINIMO_MM=120;
// Ancho (mm) al que cabe la imagen debajo de un listado de esa altura; 0 si quedaría demasiado pequeña para leerla.
export function anchoQueCabe(altoListadoMm,proporcion){
 const ancho=Math.min(ANCHO_MM,Math.floor((ALTO_MM-SEPARACION_MM-altoListadoMm)*proporcion));
 return ancho>=MINIMO_MM?ancho:0;
}
// Espera a que se carguen las imágenes; quita las que fallan y devuelve cuántas han sido.
export async function esperarPlanos(documento){
 const cargadas=await Promise.all([...documento.querySelectorAll("img.plano-palets")].map(async img=>{
  if(!img.complete)await new Promise(listo=>{img.onload=img.onerror=listo;});
  if(img.naturalWidth)return true;
  img.remove();return false;
 }));
 return cargadas.filter(ok=>!ok).length;
}
// Ajusta cada imagen al hueco de su hoja en el documento de impresión. Si no cabe, se quita: nunca añade una página.
export function encajarPlanos(documento){
 for(const img of documento.querySelectorAll("img.plano-palets")){
  const hoja=img.closest(".batch-summary"),mm=96/25.4,antes=hoja.style.width;
  img.style.display="none";hoja.style.width=ANCHO_MM+"mm";
  const ancho=anchoQueCabe(hoja.getBoundingClientRect().height/mm,img.getAttribute("width")/img.getAttribute("height"));
  hoja.style.width=antes;
  if(!ancho){img.remove();continue;}
  img.style.display="block";img.style.width=ancho+"mm";
 }
}
