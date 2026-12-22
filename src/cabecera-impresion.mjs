// Rótulos grandes de la hoja de carga impresa: repartidor y matrícula, destino y observaciones.
// 22/12/2026 (0.3.130): Jose eligió las observaciones en una franja a todo el ancho, bajo repartidor y destino.
const escapar=v=>String(v??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
// Folio A4 con 11 mm de margen: 188 mm útiles, menos 4 mm a cada lado, en px de impresión (96 ppp).
const ANCHO=680;
const RELLENO_DESTINO=28,SEPARACION=14,BORDE_FRANJA=30;
let lienzo=null;
function medirEnPantalla(texto,px){
 lienzo??=document.createElement("canvas").getContext("2d");
 lienzo.font="900 "+px+"px Arial,sans-serif";
 return lienzo.measureText(texto).width;
}
// La letra más grande con la que el texto cabe en una línea.
export function letraQueCabe(texto,ancho,{max,min,espaciado=0,medir=medirEnPantalla}){
 let px=max;
 while(px>min&&medir(texto,px)+texto.length*espaciado>ancho)px-=.5;
 return px;
}
// Devuelve el HTML de los rótulos y el hueco que hay que dejar encima de la hoja original.
// Sin observaciones, la hoja queda como antes: 10 mm de hueco.
export function cabeceraImpresion({repartidor,matricula,destino,observaciones},medir=medirEnPantalla){
 const textoDestino="DESTINO: "+(destino||"SIN DESTINO");
 const textoRepartidor=(repartidor||"SIN REPARTIDOR")+": "+(matricula||"Sin matrícula");
 const nota=String(observaciones||"").replace(/\s+/g," ").trim();
 const anchoRepartidor=Math.floor(ANCHO-SEPARACION-RELLENO_DESTINO-medir(textoDestino,20)-textoDestino.length);
 // Los nombres largos encogen la letra: antes se cortaba el renglón y se perdía la matrícula.
 const letra=letraQueCabe(textoRepartidor,anchoRepartidor,{max:22,min:9,espaciado:1,medir});
 let html='<div class="destino-banner destino-'+(destino==="FERROL"?"ferrol":"coruna")+'" style="position:absolute;top:0;right:4mm;margin:0;z-index:2;font-size:20px;line-height:1.2;padding:4px 14px">'+escapar(textoDestino)+"</div>"+
  '<div class="etiqueta-repartidor" style="position:absolute;top:0;left:4mm;white-space:nowrap;margin:0;z-index:2;font-weight:800;line-height:32px;font-size:'+letra+'px;letter-spacing:1px;color:#0B2647">'+escapar(textoRepartidor)+"</div>";
 if(!nota)return {html,huecoMm:10,altoHojaMm:259};
 const letraNota=letraQueCabe(nota,ANCHO-BORDE_FRANJA,{max:42,min:12,medir});
 html+='<div class="franja-observaciones" style="position:absolute;top:9.5mm;left:4mm;right:4mm;height:12.5mm;z-index:2;display:flex;align-items:center;justify-content:center;overflow:hidden;box-sizing:border-box;border:3px solid #111;border-radius:6px;background:#fff;color:#111;font-family:Arial,sans-serif;font-weight:900;line-height:1;white-space:nowrap;font-size:'+letraNota+'px">'+escapar(nota)+"</div>";
 return {html,huecoMm:23,altoHojaMm:246};
}
