// VISURA PREPARA · Control de Cargas → panel de hojas de carga.
// Al abrir una carga que nadie ha empezado, se elige el operario y la carga queda «En preparación»
// en el panel con el mismo comando del servidor que usa el panel (visura_p3_comando «iniciar»).
// Nunca cambia una carga ya asignada ni una ya controlada.
const LP=/^LP[0-9]{2}-[0-9]{4,6}$/;
const HASH=/^[a-f0-9]{64}$/;
const num=v=>v==null||v===""||!Number.isFinite(Number(v))||Number(v)<0?null:Number(v);
const ent=v=>{const n=num(v);return Number.isInteger(n)?n:null;};
export function datosCarga(load){
 return {peso:num(load.weight??load.peso_kg),visitas:ent(load.visits??load.visitas),referencias:ent(load.refs??load.referencias),
  ruta:String(load.route??load.ruta??"").slice(0,120),matricula:String(load.plate??load.matricula??"").slice(0,40)};
}
// ¿Hay que preguntar operario al abrir? Solo si la carga no está empezada ni controlada en el panel.
export function necesitaOperario(fila){return !fila||fila.estado==="sin_iniciar";}

function elegir(operarios,codigo){
 return new Promise(resolve=>{
  const dlg=document.createElement("dialog");dlg.className="p3-pick cc-pick";
  dlg.innerHTML='<h3>¿Quién empieza '+codigo+'?</h3><p>La carga saldrá como iniciada en el panel de hojas de carga.</p><div class="p3-pick-list"></div>'+
   '<button type="button" class="cc-pick-ver">Solo consultar (no iniciar)</button><button type="button" class="p3-cancel">Cancelar</button>';
  let valor=null;
  const lista=dlg.querySelector(".p3-pick-list");
  for(const o of operarios){
   const b=document.createElement("button");b.type="button";b.textContent=o.nombre;
   b.onclick=()=>{valor={tipo:"operario",operario:o};dlg.close();};lista.append(b);
  }
  dlg.querySelector(".cc-pick-ver").onclick=()=>{valor={tipo:"consultar"};dlg.close();};
  dlg.querySelector(".p3-cancel").onclick=()=>{valor=null;dlg.close();};
  dlg.addEventListener("close",()=>{dlg.remove();resolve(valor);},{once:true});
  document.body.append(dlg);dlg.showModal();
 });
}

export function crearInicioPanel({client,almacen="COR_01_COR",confirmar=t=>confirm(t),avisar=t=>alert(t)}){
 // Devuelve true para abrir la carga, false para no abrirla.
 return async function iniciar(load,fila,filas=[]){
  if(!necesitaOperario(fila))return true;
  const hash=String(load.pdfHash||load.pdf_hash||"");
  if(!LP.test(String(load.id))||!HASH.test(hash)){
   avisar("Esta carga no tiene código LP o huella de PDF válida: se abre sin marcarla como iniciada en el panel.");
   return true;
  }
  const {data:operarios,error}=await client.from("visura_p3_operarios").select("id,nombre").eq("almacen",almacen).eq("activo",true).order("nombre");
  if(error||!operarios?.length){avisar("No se ha podido consultar la lista de operarios (¿sin conexión?). Se abre la carga sin iniciarla en el panel.");return true;}
  const eleccion=await elegir(operarios,load.id);
  if(!eleccion)return false;
  if(eleccion.tipo==="consultar")return true;
  const op=eleccion.operario;
  const otra=(filas||[]).find(f=>f.operario_id===op.id&&f.estado==="en_preparacion"&&f.codigo!==load.id);
  if(otra&&!confirmar(op.nombre+" tiene activa "+otra.codigo+". Se cerrará al empezar "+load.id+". ¿Continuar?"))return false;
  const args={p_operacion:crypto.randomUUID(),p_tipo:"iniciar",p_almacen:almacen,p_codigo:load.id,p_pdf_hash:hash,p_operario:op.id,p_datos:datosCarga(load),p_confirmar:!!otra};
  let {error:err}=await client.rpc("visura_p3_comando",args);
  if(err&&/CONFIRMAR_(CIERRE_ANTERIOR|REASIGNACION)/.test(err.message)){
   if(!confirmar("Hay otra asignación activa. ¿Confirmas el cierre anterior y el nuevo inicio?"))return false;
   ({error:err}=await client.rpc("visura_p3_comando",{...args,p_operacion:crypto.randomUUID(),p_confirmar:true}));
  }
  if(err){avisar("El panel no ha aceptado el inicio ("+err.message+"). La carga se abre igualmente.");}
  return true;
 };
}
