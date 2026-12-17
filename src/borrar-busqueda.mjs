// 0.3.115 (pedido por Jose el 17/12/2026): cruz ✕ para borrar lo escrito en TODOS los buscadores de la app.
// El iPhone (Safari) no enseña la cruz propia de los campos de búsqueda, así que se pone una nuestra.
// Funciona también con buscadores que se vuelven a pintar al escribir (p. ej. Control de Cargas).
// El campo NO se mueve de sitio (moverlo le quitaría el foco mientras se escribe): la cruz se pone a su lado
// y se coloca encima de su borde derecho.
const ESTILO="input[type=search].vs-con-cruz{padding-right:46px!important}"+
 "input[type=search].vs-con-cruz::-webkit-search-cancel-button{-webkit-appearance:none;display:none}"+
 ".vs-borrar{position:absolute;z-index:2;transform:translateY(-50%);width:34px;height:34px;border:0;border-radius:50%;background:#dfe7ef;color:#183c5b;font:800 16px/1 Arial,sans-serif;padding:0;margin:0;cursor:pointer;display:flex;align-items:center;justify-content:center;min-height:0!important;min-width:0!important}"+
 ".vs-borrar[hidden]{display:none!important}";

function colocar(input,boton){
 const padre=input.parentNode;if(!padre||boton.hidden)return;
 boton.style.top=(input.offsetTop+input.offsetHeight/2)+"px";
 boton.style.left=(input.offsetLeft+input.offsetWidth-40)+"px";
}

export function ponerCruz(input,doc=document){
 if(!input||input.dataset.vsCruz||input.dataset.sinCruz!==undefined)return null;
 // Buscadores que ya traen su propia cruz (panel de cargas).
 if(input.nextElementSibling?.matches?.(".p3-search-clear"))return null;
 const padre=input.parentNode;if(!padre)return null;
 input.dataset.vsCruz="1";input.classList.add("vs-con-cruz");
 const vista=doc.defaultView;
 if(vista&&vista.getComputedStyle(padre).position==="static")padre.style.position="relative";
 const boton=doc.createElement("button");boton.type="button";boton.className="vs-borrar";
 boton.setAttribute("aria-label","Borrar lo escrito");boton.title="Borrar lo escrito";boton.textContent="✕";
 boton.hidden=!input.value;input.insertAdjacentElement("afterend",boton);colocar(input,boton);
 // Que el toque no quite el foco del campo antes de borrar.
 boton.addEventListener("pointerdown",e=>e.preventDefault());
 boton.addEventListener("click",e=>{
  e.preventDefault();e.stopPropagation();
  const id=input.id;input.value="";boton.hidden=true;
  input.dispatchEvent(new Event("input",{bubbles:true}));
  input.dispatchEvent(new Event("search",{bubbles:true}));
  // Algunas pantallas vuelven a pintar el buscador: se enfoca el que quede.
  const actual=(id&&doc.getElementById(id))||input;
  try{actual.focus();}catch{}
 });
 return boton;
}

export function activarBorrarBusquedas(doc=document){
 if(!doc?.body||doc.body.dataset.vsCruzActiva)return;
 doc.body.dataset.vsCruzActiva="1";
 const style=doc.createElement("style");style.textContent=ESTILO;doc.head.appendChild(style);
 const revisar=raiz=>{
  if(raiz.matches?.('input[type="search"]'))ponerCruz(raiz,doc);
  raiz.querySelectorAll?.('input[type="search"]').forEach(i=>ponerCruz(i,doc));
 };
 revisar(doc.body);
 new MutationObserver(cambios=>{for(const c of cambios)for(const n of c.addedNodes)if(n.nodeType===1)revisar(n);}).observe(doc.body,{childList:true,subtree:true});
 const botonDe=i=>i.nextElementSibling?.classList?.contains("vs-borrar")?i.nextElementSibling:null;
 const actualizar=e=>{const i=e.target;if(i?.matches?.('input[type="search"]')&&i.dataset.vsCruz){const b=botonDe(i);if(b){b.hidden=!i.value;colocar(i,b);}}};
 doc.defaultView?.addEventListener("resize",()=>doc.querySelectorAll("input.vs-con-cruz").forEach(i=>{const b=botonDe(i);if(b)colocar(i,b);}));
 doc.addEventListener("input",actualizar,true);doc.addEventListener("change",actualizar,true);doc.addEventListener("focusin",actualizar,true);
}
