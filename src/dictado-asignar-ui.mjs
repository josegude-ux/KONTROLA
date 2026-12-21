// VISURA PREPARA · Pantalla «Asignar por voz» del panel de cargas (0.3.120).
import {interpretar,hablaDeHechas,comprobar,huella,vista} from "./dictado-asignar.mjs";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const CSS=`#vozPanel{scroll-margin-top:calc(var(--p3-head-h,110px) + 16px);margin:12px 0;padding:14px;border:2px solid #9cc3e0;border-radius:13px;background:#f6fafd}#vozPanel textarea{width:100%;box-sizing:border-box;min-height:130px;font:inherit;font-size:18px;padding:12px;border:2px solid #9cc3e0;border-radius:12px}
#vozPanel select{width:100%;font-size:16px;min-height:46px;margin-top:4px}#vozPanel .voz-fila{border:1px solid #cadbe9;border-left:6px solid #2c8a57;border-radius:12px;padding:12px;margin:10px 0;background:#fff}
#vozPanel .voz-fila.duda{border-left-color:#d98a00}#vozPanel .voz-fila.error{border-left-color:#c0392b}#vozPanel .voz-nombre{font-size:19px;font-weight:800}
#vozPanel .voz-msg{margin:8px 0 0;font-weight:650}#vozPanel .voz-msg.error{color:#a93226}#vozPanel .voz-msg.duda{color:#8a5600}#vozPanel .voz-msg.aviso{color:#33566f}
#vozPanel .voz-dos{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}#vozPanel .actions{flex-wrap:wrap}#vozPanel .btn{min-height:48px}@media(max-width:520px){#vozPanel .voz-dos{grid-template-columns:1fr}}`;

// Cargas que empiezan ahora (arranca el reloj) o cargas ya hechas (se cierran con su operario, sin tiempo).
// datos(): {operarios,cargas,activas,dia} con lo último recibido; actualizar(): vuelve a leer el servidor; asignar(fila): guarda una.
export function crearDictadoAsignar({panel,contenido,boton,datos,actualizar,asignar,avisar,alTerminar=()=>{}}){
 let filas=null,hechas=false,texto="",guardando=false,aviso="",hecho="";
 const abiertas=new Set();
 if(!document.getElementById("vozCss")){const st=document.createElement("style");st.id="vozCss";st.textContent=CSS;document.head.append(st);}
 const opcion=(v,t,sel)=>'<option value="'+esc(v)+'"'+(sel?" selected":"")+'>'+esc(t)+'</option>';

 const leer=()=>({...datos(),hechas});
 function pintar(){contenido.innerHTML=(aviso?'<div class="notice warn" role="alert">'+esc(aviso)+'</div>':"")+(hecho?'<div class="notice ok" role="status">'+esc(hecho)+'</div>':"")+(filas?revision():dictado());}
 function dictado(){
  return '<label for="vozTexto" class="formlabel">Toca el cuadro y pulsa el micrófono 🎤 del teclado (abajo a la derecha)</label>'+
   '<textarea id="vozTexto" autocomplete="off" spellcheck="false" placeholder="La 859 la hizo Rivadas, la 860 la hizo Budiño…">'+esc(texto)+'</textarea>'+
   '<p class="thin">Di las tres últimas cifras de la carga y el operario.<br><b>Ya hechas:</b> «la 859 la hizo Rivadas». Puedes decir varias por operario.<br><b>Empiezan ahora:</b> «Rivadas la 859». Arranca su tiempo; una por operario.</p>'+
   '<div class="actions"><button type="button" class="btn" data-voz="revisar">Revisar</button><button type="button" class="btn ghost" data-voz="borrar">Borrar texto</button></div>';
 }
 function revision(){
  const d=leer(),r=comprobar(filas,d),nuevas=r.filas.filter(x=>!x.hecha).length,faltan=r.filas.filter(x=>x.noEsta).length;
  return '<label class="formlabel">¿Qué son estas cargas?<select data-voz-modo>'+opcion("hechas","Ya están hechas: cerrar",hechas)+opcion("ahora","Empiezan ahora: iniciar",!hechas)+'</select></label><p class="muted">Comprueba la lista. No se guarda nada hasta que pulses el botón del final.</p>'+
   (faltan?'<div class="notice warn">'+(faltan===1?"Hay 1 carga que no está":"Hay "+faltan+" cargas que no están")+' en VISURA en el día elegido. Importa el PDF o quita lo que falta para guardar el resto.<div class="actions"><button type="button" class="btn light" data-voz="quitar-faltan">'+(faltan===1?"Quitarla":"Quitar las "+faltan)+'</button></div></div>':"")+r.filas.map((x,i)=>filaHTML(x,i,d)).join("")+
   (r.pendientes?'<p class="voz-msg error">'+(r.pendientes===1?"Queda 1 por revisar.":"Quedan "+r.pendientes+" por revisar.")+'</p>':"")+
   '<div class="actions"><button type="button" class="btn" data-voz="guardar"'+(r.todoListo&&nuevas&&!guardando?"":" disabled")+'>'+(guardando?"Guardando…":(hechas?"✓ Cerrar cargas (":"✓ Asignar (")+nuevas+")")+'</button><button type="button" class="btn ghost" data-voz="volver"'+(guardando?" disabled":"")+'>Volver al texto</button></div>';
 }
 function filaHTML(x,i,d){
  const f=x.fila,op=d.operarios.find(o=>o.id===f.operario),c=d.cargas.find(k=>k.codigo===f.carga);
  const editar=x.errores.length||abiertas.has(f.id),clase=x.errores.length?"error":x.lista?"":"duda",oido=[f.oidoNombre,f.oidoCarga].filter(Boolean).join(" · ");
  const datosCarga=k=>[k.codigo,k.repartidor,k.matricula,k.peso?k.peso+" kg":""].filter(Boolean).join(" · ");
  let h='<div class="voz-fila '+clase+'"><div class="line"><div>'+(op&&c&&!editar?'<div class="voz-nombre">'+esc(op.nombre)+' → '+esc(c.codigo)+'</div><div class="mini">'+esc([c.repartidor,c.matricula,c.peso?c.peso+" kg":""].filter(Boolean).join(" · "))+'</div>':'<div class="voz-nombre">Asignación '+(i+1)+'</div>')+
   (oido?'<div class="mini">He oído: «'+esc(oido)+'»</div>':"")+'</div></div>';
  if(editar){
   const primero=(lista,ids,k)=>[...lista.filter(o=>ids.includes(o[k])),...lista.filter(o=>!ids.includes(o[k]))];
   const libres=d.cargas.filter(k=>k.estado!=="Finalizada"||k.codigo===f.carga);
   h+='<div class="voz-dos"><label class="formlabel">Operario<select data-voz-campo="operario" data-id="'+esc(f.id)+'">'+opcion("","Elegir…",!f.operario)+primero(d.operarios,f.opciones,"id").map(o=>opcion(o.id,o.nombre,o.id===f.operario)).join("")+'</select></label>'+
    '<label class="formlabel">Carga<select data-voz-campo="carga" data-id="'+esc(f.id)+'">'+opcion("","Elegir…",!f.carga)+primero(libres,f.opcionesCarga,"codigo").map(k=>opcion(k.codigo,datosCarga(k),k.codigo===f.carga)).join("")+'</select></label></div>';
  }
  h+=x.errores.map(t=>'<p class="voz-msg error">'+esc(t)+'</p>').join("")+(x.lista?"":x.dudas.map(t=>'<p class="voz-msg duda">'+esc(t)+'</p>').join(""))+x.avisos.map(t=>'<p class="voz-msg aviso">'+esc(t)+'</p>').join("");
  const botones=(!x.errores.length&&!x.lista?'<button type="button" class="btn light" data-voz="confirmar" data-id="'+esc(f.id)+'">Es correcto</button>':"")+(editar?"":'<button type="button" class="btn ghost" data-voz="cambiar" data-id="'+esc(f.id)+'">Cambiar</button>')+'<button type="button" class="btn ghost" data-voz="quitar" data-id="'+esc(f.id)+'" aria-label="Quitar la asignación '+(i+1)+'">Quitar</button>';
  return h+'<div class="actions">'+botones+'</div></div>';
 }

 async function guardar(){
  if(guardando)return;
  const visto=vista(comprobar(filas,leer()));
  guardando=true;aviso="";pintar();
  let guardadas=0;
  try{
   if(!await actualizar()){aviso="Sin conexión con el servidor: no se ha guardado nada. Inténtalo otra vez.";return;}
   const r=comprobar(filas,leer());
   if(!r.todoListo||vista(r)!==visto){aviso="Ha habido cambios desde otro aparato. Revisa la lista y vuelve a pulsar el botón del final.";return;}
   for(const x of r.orden){
    const res=await asignar({codigo:x.fila.carga,operario:x.fila.operario,hecha:hechas,confirmar:x.cierra?.length>0||!!x.cambia});
    if(!res.ok){aviso=(guardadas?"Guardadas "+guardadas+". ":"")+x.fila.carga+": "+res.motivo+" Las que faltan siguen en la lista.";break;}
    guardadas++;
   }
   await actualizar();
   if(aviso){const c=comprobar(filas,leer());filas=c.filas.filter(x=>!x.hecha).map(x=>x.fila);if(!filas.length){aviso="";}}
   if(!aviso){filas=null;texto="";abiertas.clear();hecho=guardadas===1?"✓ 1 carga "+(hechas?"cerrada":"asignada")+".":"✓ "+guardadas+" cargas "+(hechas?"cerradas":"asignadas")+".";avisar(hecho,"ok");}
  }catch(e){aviso="No se ha podido terminar: "+String(e?.message||e)+". Revisa la lista antes de repetir.";}
  finally{guardando=false;pintar();alTerminar();panel.scrollIntoView({block:"start"});}
 }
 contenido.addEventListener("input",e=>{if(e.target.id==="vozTexto")texto=e.target.value;});
 contenido.addEventListener("change",e=>{
  if(e.target.matches("[data-voz-modo]")&&!guardando){hechas=e.target.value==="hechas";for(const f of filas)f.confirmada="";pintar();return;}
  const campo=e.target.dataset?.vozCampo;if(!campo||guardando)return;
  const f=filas?.find(x=>x.id===e.target.dataset.id);if(!f)return;
  f[campo]=e.target.value;abiertas.add(f.id);if(campo==="operario")f.nombreSeguro=true;f.confirmada="";pintar();
 });
 contenido.addEventListener("click",async e=>{
  const b=e.target.closest("[data-voz]");if(!b||guardando)return;
  const que=b.dataset.voz,f=filas?.find(x=>x.id===b.dataset.id);
  if(que==="guardar"){await guardar();return;}
  aviso=hecho="";
  if(que==="borrar"){texto="";pintar();contenido.querySelector("#vozTexto").focus();return;}
  if(que==="revisar"){
   texto=contenido.querySelector("#vozTexto").value;
   if(!texto.trim())aviso="Dicta primero, por ejemplo: «Rivadas la 859».";
   else{b.disabled=true;b.textContent="Comprobando…";await actualizar();const l=interpretar(texto,datos());hechas=hablaDeHechas(texto);abiertas.clear();if(l.length)filas=l;else aviso="No he entendido ninguna asignación. Di el operario y las tres últimas cifras de la carga.";}
   pintar();panel.scrollIntoView({block:"start"});return;
  }
  if(que==="volver")filas=null;
  if(que==="quitar-faltan"){const fuera=new Set(comprobar(filas,leer()).filas.filter(x=>x.noEsta).map(x=>x.fila));filas=filas.filter(x=>!fuera.has(x));if(!filas.length)filas=null;}
  if(que==="quitar"){filas=filas.filter(x=>x!==f);if(!filas.length)filas=null;}
  if(que==="cambiar")abiertas.add(f.id);
  if(que==="confirmar"){f.confirmada=huella(f);abiertas.delete(f.id);}
  pintar();
 });
 boton.addEventListener("click",()=>{
  if(!datos().operarios.length){avisar("Aún no se ha podido leer la lista de operarios del servidor. Espera unos segundos.","warn");return;}
  aviso=hecho="";panel.classList.remove("hidden");pintar();panel.scrollIntoView({block:"start"});contenido.querySelector("#vozTexto")?.focus();
 });
}
