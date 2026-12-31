import {activarBorrarBusquedas} from "./borrar-busqueda.mjs";
import {mountControlHorario} from "./control-horario/control-horario.mjs";
import {mountEtiquetasCarga,imprimirEnMarco,esIosInstalada} from "./etiquetas-carga-ui.mjs";
import {mountInformeLacteos} from "./informe-lacteos-ui.mjs";
import {fechaAlmacen} from "./business-date.mjs";
import {fechaOperativa,fechaCargaAcreditada,fechaRecepcionAcreditada,verificablesHoy,sinFechaVerificables,pendientesRecepcion,resetJornada} from "./control-cargas-jornada.mjs";
import {articulosDeCargas,buscarArticulosDeCargas,lugarDeFila,cantidadEnCarga,ubicacionesEnCargas,validarVistaPreviaMovimiento} from "./prepara-consulta.mjs";
import {diaDeTrabajo} from "./control-cargas-preparacion.mjs";
import {montarMatriculas} from "./muelle-matriculas.mjs";
import {montarPedidos,borrarCopias} from "./pedidos-cliente.mjs";
import {crearNombres} from "./nombres-articulo.mjs";
import {filtrarArchivoLogico} from "./archive-view.mjs";
import {claveParaEntrar,necesitaClaveNueva,validarClaveNueva} from "./primer-acceso.mjs";
import {SUPABASE_URL,SUPABASE_KEY,PDF_BUCKET,APP_VERSION} from "./config.mjs";
import {agruparPasillos,ordenarCargas,formatearHuecosPalets} from "./logic.mjs";
import {buildVerificationLines,parseCheckedQuantity,summarizeVerification} from "./verification.mjs";
import {buildPreparationReport,filterProducts,desglosarBultos,totalBultosDelDesglose} from "./report.mjs";
import {crearMatrizPasillos,crearListadoPasillosA4,etiquetaUnidad} from "./aisle-matrix.mjs";
import {generarPdfHojas} from "./print-pdf.mjs";
import {filtrarHistorial,resumenHistorial,formatoFechaCarga,csvHistorial,htmlResumenHistorial} from "./history.mjs";
import {createAdminController} from "./admin.mjs";
import {parsePdfFile,leerPaginasPdf} from "./pdf.mjs";
import {subirFacturas,consultarClientes,textoClientes} from "./facturas-cliente.mjs";
import {publicarPdfEnServidor} from "./preparacion-publicacion.mjs";
import {cargasCabeceraPendiente,cabeceraLeida,cabeceraSinMetadatos,cargaHuecosPendientes} from "./legacy-header.mjs";
import {capacidadDeCarga,evaluarHuecosCamion} from "./palet-viabilidad.mjs";
import {apodosEquipo} from "./apodos-repartidores.mjs";
const $=id=>document.getElementById(id);
let client=null,user=null,profile=null,loads=[],current=null,currentPreparation=null,groups=[],selectedAisle="TODOS",busy=false,opening=false;
let reviewLoads=[],recepcionRows=[],jornadaFecha=fechaOperativa(),historyParent="cargasMenuView",currentVerification=null,verificationLines=[];
// Modo estrictamente loopback: no conecta con servicios empresariales.
const RECEPCION_LAB=(["localhost","127.0.0.1","[::1]"].includes(location.hostname)&&new URLSearchParams(location.search).get("visura15_recepcion_lab")==="1");
let labRecepcionUi=null;
let checklistUi=null;
let warehouses=[],selectedWarehouse=localStorage.getItem("kontrola-warehouse")||"COR_01_COR",adminController=null;
let loadsParent="homeView",reviewLoadsParent="homeView",loadsMode="preparacion",currentReadOnly=false,detailBackView="loadsView",historyRows=[],historyReady=false,adminParent="homeView",prepTimerId=null;
let loadsRequestSerial=0,legacyHeaderBusy=false;
let articulosCargas=[],origenesMovimientos=[],articulosWarehouse=null,articulosSerial=0;
const legacyHeaderCache=new Map();
const truckCapacitySession=new Map();
let truckCapacityTouched=false;
$("appVersion").textContent=APP_VERSION;
$("loginVersion").textContent=APP_VERSION;
const visible=(element,show)=>{element.hidden=!show;};
const status=(id,message="",level="")=>{const el=$(id);el.textContent=message;el.className="status "+level;};
const global=(message="",level="")=>status("globalMessage",message,level);
const fmt=n=>n==null?"—":Number(n).toLocaleString("es-ES",{maximumFractionDigits:3});
const validRequest=(warehouse,userId)=>selectedWarehouse===warehouse&&user?.id===userId;
const errorText=e=>{const msg=String(e?.message||e||"Error");if(/relation .* does not exist|schema cache|could not find the function|PGRST202|PGRST205/i.test(msg))return "KONTROLA aún no tiene instalada la migración de base de datos. Contacta con administración.";return msg;};
const escapeHtml=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function switchView(id,{force=false}={}){
  // El repartidor solo tiene «Pedidos por cliente» y Ajustes; el servidor tampoco le da nada más.
  if(esRepartidor()&&id!=="settingsView")id="pedidosView";
  if(!force&&(busy||opening)){
    global("Hay una operación en curso. Espera a que termine antes de cambiar de pantalla.","error");
    return false;
  }
  for(const element of document.querySelectorAll(".view"))visible(element,element.id===id);
  // El único botón visible de retorno se mantiene en la barra superior fija.
  $("globalBack").hidden=id==="homeView"||(esRepartidor()&&id==="pedidosView"&&pedidosEnRaiz);
  if(id!=="detailView")stopPreparationClock();
  global();
  window.scrollTo({top:0,behavior:"instant"});
  armarAtrasNavegador(id);
  return true;
}
// 0.3.93: la flecha atrás del navegador (y el gesto/botón atrás del móvil) hace lo mismo que
// «← Volver»: mientras no se está en el inicio hay una entrada de historial de reserva; al
// pulsar atrás se gasta, se vuelve un paso dentro de la app y, si no se ha llegado al inicio,
// se vuelve a poner. En el inicio, atrás sale de la app como siempre.
let reservaAtras=false;
function armarAtrasNavegador(id){
  if(id!=="homeView"&&!reservaAtras&&!$("shell").hidden){
    history.pushState({visuraAtras:true},"",location.href);reservaAtras=true;
  }
}
window.addEventListener("popstate",()=>{
  if(!reservaAtras||history.state?.visuraAtras)return;
  reservaAtras=false;
  const view=document.querySelector("#shell .view:not([hidden])")?.id;
  if($("shell").hidden||!view||view==="homeView")return;
  $("globalBack").click();
  // La vuelta desde Hojas de carga puede tardar un instante (lo confirma el panel).
  setTimeout(()=>{const ahora=document.querySelector("#shell .view:not([hidden])")?.id;if(ahora&&ahora!=="homeView")armarAtrasNavegador(ahora);},450);
});
let pedidos=null,pedidosEnRaiz=true;
const esRepartidor=()=>profile?.rol==="repartidor";
const PERFIL_REPARTIDOR="visura_repartidor_v1";
// Cuenta de repartidor: no está en usuarios_app. Se recuerda para poder abrir la app sin cobertura.
async function perfilRepartidor(authUser){
  let r;
  try{r=await client.rpc("visura_repartidor_perfil");}catch(error){r={error};}
  if(r.error)throw r.error;
  if(r.data?.id!==authUser.id)return null;
  const perfil={...r.data,rol:"repartidor",activo:true};
  try{localStorage.setItem(PERFIL_REPARTIDOR,JSON.stringify(perfil));}catch{}
  return perfil;
}
function repartidorGuardado(authUser){
  try{const p=JSON.parse(localStorage.getItem(PERFIL_REPARTIDOR)||"null");return p?.id===authUser.id?p:null;}catch{return null;}
}
// conservar: sin conexión con el servidor la sesión sigue; no se borran los pedidos guardados en el aparato.
function loggedOut(message="",{conservar=false}={}){
  desmontarControlHorario();
  checklistUi?.clear?.();checklistUi=null;
  pedidos?.cerrar();pedidos=null;$("pedidosRoot").replaceChildren();
  if(!conservar){borrarCopias(localStorage);try{localStorage.removeItem(PERFIL_REPARTIDOR);}catch{}}
  const cargasFrame=$("prueba3Frame");if(cargasFrame){cargasFrame.src="about:blank";delete cargasFrame.dataset.scope;}
  const r5Frame=$("preparacionR5Frame");if(r5Frame){r5Frame.src="about:blank";delete r5Frame.dataset.scope;delete r5Frame.dataset.accountId;delete r5Frame.dataset.warehouse;}
  const r5Status=$("preparacionR5Status");if(r5Status)r5Status.textContent="Motor R5 LAB pendiente de apertura.";
  user=null;profile=null;loads=[];historyRows=[];historyReady=false;current=null;currentPreparation=null;currentReadOnly=false;reviewLoads=[];recepcionRows=[];jornadaFecha=fechaOperativa();currentVerification=null;verificationLines=[];
  stopPreparationClock();
  loadsRequestSerial++;legacyHeaderCache.clear();legacyHeaderBusy=false;
  truckCapacitySession.clear();truckCapacityTouched=false;
  articulosCargas=[];origenesMovimientos=[];articulosWarehouse=null;articulosSerial++;
  // La consulta y los borradores son de sesión: nunca mostrar datos a otro operario.
  for(const id of ["articulosBuscar","movimientoDestino","movimientoCantidad"])$(id).value="";
  $("movimientoOrigenArticulo").replaceChildren();
  $("truckCapacityPanel").hidden=true;
  $("readLegacyHeaders").disabled=false;
  $("globalBack").hidden=true;
  adminController?.clearSensitive?.();
  // El mismo móvil puede utilizarse por varios trabajadores: eliminar también
  // datos anteriores de vistas ocultas y deshabilitar descargas del historial.
  for(const id of ["userName","profileName","profileRole","globalMessage",
    "operatorSummary","operatorSummaryStatus","operatorActivity","loadsList","reviewLoadsList",
    "historyList","historySummary","historyStatusMessage","recepcionList","recepcionStatus","reviewDayStatus","legacyHeaderStatus","productList",
    "verificationLines","detailFacts","detailTitle","detailSubtitle",
    "articulosResultados","articulosEstado","movimientosEstado","movimientosResultado",
    "prepStatus","aisleTabs","truckCapacityResult","truckCapacitySource","reviewDetailTitle","reviewDetailSubtitle",
    "reviewStatus","reviewProgress","reportTitle","reportPaper","settingsStatus"]){
    const node=$(id);if(node)node.replaceChildren();
  }
  $("loginPassword").value="";
  mostrarFormularioClaveNueva(false);
  $("historyDownload").disabled=true;$("historyPrint").disabled=true;
  visible($("reportView"),false);
  document.body.classList.remove("report-open");
  document.body.classList.remove("auth-checking");
  visible($("shell"),false);visible($("loginView"),true);
  status("authMessage",message,message?"error":"");
}
async function authorize(authUser){
  const {data,error}=await client.rpc("kontrola_mi_perfil").then(r=>r,error=>({error}));
  let ownProfile=Array.isArray(data)?data[0]:data;
  if(error){
    ownProfile=falloDeRed(error)?repartidorGuardado(authUser):null;
    if(!ownProfile)throw error;
  }else if(!ownProfile)ownProfile=await perfilRepartidor(authUser);
  if(!ownProfile?.activo||ownProfile.id!==authUser.id||!["operario","responsable","administrador","repartidor"].includes(ownProfile.rol))throw Error("Cuenta no habilitada. Solicita acceso a administración.");
  if(necesitaClaveNueva(authUser)){
    // Primer acceso: no se entra en la app hasta elegir contraseña propia.
    document.body.classList.remove("auth-checking");
    visible($("shell"),false);visible($("loginView"),true);
    mostrarFormularioClaveNueva(true);
    status("authMessage","Hola "+(ownProfile.nombre||"")+". Antes de seguir, elige tu contraseña.");
    return;
  }
  mostrarFormularioClaveNueva(false);
  user=authUser;profile=ownProfile;
  $("userName").textContent=ownProfile.nombre||authUser.email||"Usuario";
  $("profileName").textContent=ownProfile.nombre||authUser.email||"";
  // Los preparadores no usan VISURA: quien entra con rol «operario» es el controlador de cargas.
  $("profileRole").textContent=ownProfile.rol==="operario"?"controlador":ownProfile.rol;
  visible($("openAdmin"),ownProfile.rol==="administrador");
  visible($("cargasAdministrar"),ownProfile.rol==="administrador");
  visible($("cargasImportar"),ownProfile.rol==="administrador");
  visible($("recepcionIncidenciasAdmin"),ownProfile.rol==="administrador");
  visible($("importLoadsShortcut"),ownProfile.rol==="administrador");
  visible($("preparacionControlHorario"),ownProfile.rol==="administrador");
  visible($("openMatriculas"),ownProfile.rol==="administrador");
  visible($("openPedidos"),ownProfile.rol==="administrador");
  document.body.classList.remove("auth-checking");
  visible($("loginView"),false);visible($("shell"),true);switchView("homeView");
  if(esRepartidor()){renderConnection();abrirPedidos();return;}
  await loadWarehouses();
  await refreshOperatorDashboard().catch(()=>{});
}
async function loadWarehouses(){
  const {data,error}=await client.rpc("kontrola_mis_almacenes");
  if(error)throw error;
  warehouses=data||[];
  if(!warehouses.some(item=>item.codigo===selectedWarehouse))selectedWarehouse=warehouses[0]?.codigo||"COR_01_COR";
  localStorage.setItem("kontrola-warehouse",selectedWarehouse);
  for(const id of ["homeWarehouse","adminWarehouse","historyWarehouse"]){
    const select=$(id);select.replaceChildren();
    for(const warehouse of warehouses){const option=document.createElement("option");option.value=warehouse.codigo;option.textContent=warehouse.nombre;select.appendChild(option);}
    select.value=selectedWarehouse;
  }
  renderWarehouseTabs("prepWarehouseTabs");
  renderWarehouseTabs("reviewWarehouseTabs");
  updateWarehouseLabels();
}
function warehouseLabel(){return warehouses.find(w=>w.codigo===selectedWarehouse)?.nombre||selectedWarehouse;}
function updateWarehouseLabels(){
  $("loadsWarehouseHint").textContent="Almacén seleccionado: "+warehouseLabel()+". Solo se muestran las cargas de este almacén.";
  $("reviewWarehouseHint").textContent="Almacén seleccionado: "+warehouseLabel()+". Se muestran cargas preparadas por otro operario.";
}
function renderWarehouseTabs(id){
  const target=$(id);target.replaceChildren();
  for(const warehouse of warehouses){
    const button=document.createElement("button");button.type="button";button.textContent=warehouse.nombre;
    button.className=warehouse.codigo===selectedWarehouse?"active":"";
    button.setAttribute("aria-selected",String(warehouse.codigo===selectedWarehouse));
    button.addEventListener("click",()=>selectWarehouse(warehouse.codigo,id.startsWith("review")?"review":"preparation"));
    target.appendChild(button);
  }
}
async function selectWarehouse(code,context="home"){
  selectedWarehouse=code;localStorage.setItem("kontrola-warehouse",code);
  articulosCargas=[];origenesMovimientos=[];articulosWarehouse=null;articulosSerial++;
  $("articulosResultados").replaceChildren();$("movimientosResultado").replaceChildren();$("movimientoOrigenArticulo").replaceChildren();
  $("articulosBuscar").value="";$("movimientoDestino").value="";$("movimientoCantidad").value="";$("articulosFecha").value=diaDeTrabajo();
  $("homeWarehouse").value=code;$("adminWarehouse").value=code;$("historyWarehouse").value=code;
  renderWarehouseTabs("prepWarehouseTabs");renderWarehouseTabs("reviewWarehouseTabs");
  updateWarehouseLabels();
  if(context==="review")await refreshReviewLoads();
  else if(context==="recepcion")await refreshControlRecepcion();
  else if(context==="preparation")await refreshLoads();
  else if(context==="history")await refreshHistory();
  if(["preparacionArticulosView","preparacionMovimientosView"].includes(document.querySelector("#shell .view:not([hidden])")?.id))await refrescarArticulosCargas();
  await refreshOperatorDashboard().catch(()=>{});
}
async function refreshOperatorDashboard(){
  if(!client||!user||!selectedWarehouse)return;
  const warehouse=selectedWarehouse,userId=user.id;
  const summaryStatus=$("operatorSummaryStatus");
  const warehouseName=warehouses.find(item=>item.codigo===warehouse)?.nombre||warehouse;
  summaryStatus.className="status";
  summaryStatus.textContent="Consultando datos de "+warehouseName+"…";
  const {data:summary,error}=await client.rpc("kontrola_resumen_zona",{p_almacen:warehouse,p_dia:fechaAlmacen()});
  if(!validRequest(warehouse,userId))return;
  if(error){
    $("operatorSummary").replaceChildren();
    summaryStatus.className="status error";
    summaryStatus.textContent="No se han podido consultar las cargas de "+warehouseName+": "+errorText(error)+". Los datos del servidor no se han borrado.";
    return;
  }
  const values=Array.isArray(summary)?summary[0]:summary;
  if(!values){
    $("operatorSummary").replaceChildren();
    summaryStatus.className="status error";
    summaryStatus.textContent="El servidor no ha devuelto el resumen de "+warehouseName+". Comprueba la conexión y pulsa Actualizar.";
    return;
  }
  const target=$("operatorSummary");target.replaceChildren();
  const counters=[["Disponibles","publicadas"],["En preparación","en_preparacion"],["Por verificar","pendientes_verificacion"],["Cerradas","cerradas"]];
  let sum=0;
  for(const [label,key] of counters){
    const value=Number(values[key]||0);
    sum+=value;
    const card=document.createElement("div");card.className="fact";const small=document.createElement("small"),strong=document.createElement("b");
    small.textContent=label;strong.textContent=value;card.append(small,strong);target.appendChild(card);
  }
  summaryStatus.className="status"+(sum===0?" warning":"");
  summaryStatus.textContent=sum===0
    ?"Sin cargas en "+warehouseName+" con estos estados. Comprueba el almacén seleccionado: mostrar cero no significa que los datos se hayan eliminado."
    :"Mostrando datos de "+warehouseName+".";
}
// Al volver de «Hojas de carga» la página se recarga: un fallo puntual de red
// (iPhone recién despertado, cobertura) no debe tratarse como sesión cerrada.
function falloDeRed(error){
  return !!error&&(error.name==="AuthRetryableFetchError"||Number(error.status)===0||/fetch|network|load failed|conex/i.test(String(error.message||"")));
}
async function usuarioGuardado(client){
  let respuesta=await client.auth.getUser();
  for(let intento=0;intento<2&&falloDeRed(respuesta.error);intento++){
    await new Promise(r=>setTimeout(r,1200));
    respuesta=await client.auth.getUser();
  }
  if(falloDeRed(respuesta.error)){
    // La sesión sigue guardada en el aparato: el servidor la comprueba en authorize().
    const {data}=await client.auth.getSession();
    if(data?.session?.user)return {data:{user:data.session.user},error:null};
  }
  return respuesta;
}
async function initialize(){
  if(RECEPCION_LAB){
    // MODO AISLADO: omite Supabase, autenticación empresarial y todas las escrituras.
    const {createRecepcionLabUI}=await import('./cierre-recepcion-ui-lab.mjs');
    selectedWarehouse='COR_01_COR';
    user={id:'USUARIO-LAB-SINTETICO'};profile={rol:'operario',nombre:'LAB sintético'};
    warehouses=[{codigo:'COR_01_COR',nombre:'Coruña LAB'},{codigo:'COR_02_FER',nombre:'Ferrol LAB'}];
    labRecepcionUi=createRecepcionLabUI({switchView,refreshRecepcion:refreshControlRecepcion,
      setWarehouse:code=>{selectedWarehouse=code;}});
    client={rpc:async(name,args)=>{
      if(name!=='kontrola_panel_cargas')return {data:null,error:Error('RPC no disponible en LAB sintético')};
      try{return {data:labRecepcionUi.rpcPanel(args?.p_almacen),error:null};}
      catch(error){return {data:null,error};}
    },auth:{signOut:async()=>({error:null})}};
    $('userName').textContent='Cuenta LAB sintética';$('profileName').textContent='SIMULACIÓN LOCAL';$('profileRole').textContent='LAB';
    visible($('loginView'),false);visible($('shell'),true);switchView('controlRecepcionView');
    await refreshControlRecepcion();
    return;
  }
  status("authMessage","Conectando con el servidor…");
  try{
    // Antes de conectar: con el almacenamiento del aparato lleno, la sesión no se guarda.
    await (await import("./almacen-cargas.mjs")).liberarEspacio().catch(()=>{});
    const {createClient}=await import("../vendor/supabase.mjs");
    client=createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    adminController=createAdminController({
      client,getUser:()=>user,bucket:PDF_BUCKET,global,errorText,
      onPublished:()=>Promise.all([refreshLoads(),refreshOperatorDashboard()])
    });
    const {data,error}=await usuarioGuardado(client);
    if(error && !/session missing|auth session missing/i.test(error.message||""))throw error;
    if(data?.user) {
      try{await authorize(data.user)}catch(e){loggedOut(falloDeRed(e)?"Sin conexión con el servidor. Tu sesión sigue guardada: comprueba la cobertura y vuelve a abrir VISURA.":errorText(e),{conservar:falloDeRed(e)});}
    } else loggedOut();
    client.auth.onAuthStateChange((event,session)=>{
      if(event==="SIGNED_OUT"||!session)loggedOut();
    });
  }catch(e){loggedOut("No se ha podido conectar con Supabase: "+errorText(e),{conservar:falloDeRed(e)});}
}
$("loginForm").addEventListener("submit",async e=>{
  e.preventDefault();
  if(!client)return status("authMessage","No hay conexión con Supabase.","error");
  const email=$("loginEmail").value.trim(),password=$("loginPassword").value;
  if(!email)return;
  const button=$("loginButton");button.disabled=true;
  status("authMessage","Comprobando credenciales…");
  try{
    const {data,error}=await client.auth.signInWithPassword({email,password:claveParaEntrar(password)});
    if(error){
      if(!password&&/invalid login credentials/i.test(error.message||""))throw Error("Este usuario ya tiene contraseña. Escríbela para entrar.");
      throw error;
    }
    await authorize(data.user);
    $("loginPassword").value="";
  }catch(err){
    const msg=errorText(err);
    await client.auth.signOut().catch(()=>{});
    status("authMessage",msg,"error");
  }finally{button.disabled=false;}
});
function mostrarFormularioClaveNueva(mostrar){
  $("loginForm").hidden=mostrar;
  $("newPasswordForm").hidden=!mostrar;
  $("newPassword").value="";$("newPasswordRepeat").value="";
}
$("newPasswordForm").addEventListener("submit",async e=>{
  e.preventDefault();
  if(!client)return status("authMessage","No hay conexión con Supabase.","error");
  const clave=$("newPassword").value,repetida=$("newPasswordRepeat").value;
  const fallo=validarClaveNueva(clave,repetida);
  if(fallo)return status("authMessage",fallo,"error");
  const button=$("newPasswordButton");button.disabled=true;
  status("authMessage","Guardando contraseña…");
  try{
    const {data,error}=await client.auth.updateUser({password:clave,data:{debe_cambiar_clave:false}});
    if(error)throw error;
    await authorize(data.user);
  }catch(err){
    status("authMessage","No se ha podido guardar la contraseña: "+errorText(err),"error");
  }finally{button.disabled=false;}
});
async function refreshLoads(){
  const requestSerial=++loadsRequestSerial;
  const warehouse=selectedWarehouse,userId=user?.id;
  loads=[];$("loadsList").textContent="Consultando cargas disponibles…";
  const [panel,archivo]=await Promise.all([client.rpc("kontrola_panel_cargas_v2",{p_almacen:warehouse}),client.rpc("kontrola_codigos_archivados",{p_almacen:warehouse})]);
  if(!validRequest(warehouse,userId))return;
  if(panel.error||archivo.error){const err=panel.error||archivo.error;$("loadsList").textContent="No se pueden cargar los documentos: "+errorText(err);throw err;}
  const archivados=new Set((archivo.data||[]).map(r=>r.codigo));
  loads=ordenarCargas(filtrarArchivoLogico((panel.data||[]).map(r=>({...r,archivado:archivados.has(r.codigo)})),{vista:"activas"}));
  renderLoadList();
  // El panel actual no devuelve los campos opcionales de la cabecera del PDF.
  // Consultar SOLO la revisión vigente autorizada de cada carga; no descargar PDFs.
  const extras=new Map();
  try{
    const codes=[...new Set(loads.map(load=>load.codigo).filter(Boolean))];
    for(let start=0;start<codes.length;start+=50){
      const {data,error}=await client.from("kontrola_carga_revisiones")
        .select("codigo,observaciones:carga_datos->>observaciones,huecos_palets_grandes:carga_datos->>huecos_palets_grandes,huecos_palets_pequenos:carga_datos->>huecos_palets_pequenos,huecos_palets_europeos:carga_datos->>huecos_palets_europeos,huecos_palets_total:carga_datos->>huecos_palets_total")
        .eq("vigente",true).eq("almacen",warehouse).in("codigo",codes.slice(start,start+50));
      if(!validRequest(warehouse,userId))return;
      if(error)throw error;
      for(const row of data||[])extras.set(row.codigo,{
        observaciones:row.observaciones,
        huecos_palets_grandes:row.huecos_palets_grandes,
        huecos_palets_pequenos:row.huecos_palets_pequenos,
        huecos_palets_europeos:row.huecos_palets_europeos,
        huecos_palets_total:row.huecos_palets_total
      });
    }
  }catch(error){
    if(!validRequest(warehouse,userId))return;
    global("Cargas disponibles, pero no se pudieron consultar las observaciones y huecos de los PDF: "+errorText(error),"error");
  }
  if(!validRequest(warehouse,userId))return;
  if(requestSerial!==loadsRequestSerial)return;
  loads=loads.map(load=>{
    const enriched={...load,...(extras.get(load.codigo)||{})};
    const cached=legacyHeaderCache.get(load.documento_ruta);
    // Lectura local de un PDF verificado puede desmentir un 0 genérico guardado.
    if(cached&&cargaHuecosPendientes(enriched)&&
       [cached.huecos_palets_grandes,cached.huecos_palets_europeos,cached.huecos_palets_pequenos].some(v=>Number(v)>0))
      return {...enriched,...cached,huecos_palets_total:null,huecos_origen:"PDF releído"};
    return enriched;
  });
  renderLoadList();
}
// La recuperación es optativa, de solo lectura y limitada a cinco PDF por clic.
// No ejecuta ninguna RPC de escritura ni abre una preparación o reloj.
async function leerCabecerasAntiguas(){
  if(legacyHeaderBusy||!client||!user)return;
  const warehouse=selectedWarehouse,userId=user.id,serial=loadsRequestSerial;
  const statusElement=$("legacyHeaderStatus"),button=$("readLegacyHeaders");
  const candidates=cargasCabeceraPendiente(
    loads.filter(load=>!legacyHeaderCache.has(load.documento_ruta)),
    $("loadSearch").value,5
  );
  if(!candidates.length){
    statusElement.textContent="No hay cargas antiguas pendientes con PDF accesible en este filtro.";
    return;
  }
  legacyHeaderBusy=true;button.disabled=true;
  let recovered=0,withoutData=0,failed=0;
  try{
    for(let i=0;i<candidates.length;i++){
      if(!validRequest(warehouse,userId)||serial!==loadsRequestSerial)return;
      const load=candidates[i];
      statusElement.textContent="Leyendo cabecera "+(i+1)+" de "+candidates.length+" · "+load.codigo+" (solo consulta)…";
      try{
        const {data,error}=await client.storage.from(PDF_BUCKET).download(load.documento_ruta);
        if(error)throw error;
        if(!validRequest(warehouse,userId)||serial!==loadsRequestSerial)return;
        const original=new File([data],load.codigo+".pdf",{type:"application/pdf"});
        const parsed=await parsePdfFile(original,{warehouse});
        if(!validRequest(warehouse,userId)||serial!==loadsRequestSerial)return;
        const extras=cabeceraLeida(load,parsed,warehouse);
        if(!extras)throw Error("El documento no coincide con la carga o el almacén");
        const index=loads.findIndex(item=>item.codigo===load.codigo&&item.documento_ruta===load.documento_ruta);
        if(index<0)continue;
        legacyHeaderCache.set(load.documento_ruta,extras);
        loads[index]={...loads[index],...extras};
        renderLoadList();
        if(cabeceraSinMetadatos(extras))withoutData++;
        else recovered++;
      }catch(error){
        if(!validRequest(warehouse,userId)||serial!==loadsRequestSerial)return;
        failed++;
      }
    }
    if(!validRequest(warehouse,userId)||serial!==loadsRequestSerial)return;
    statusElement.textContent="Lectura terminada: "+recovered+" con datos, "+withoutData+
      " sin datos y "+failed+" con error. Solo se muestran en este dispositivo; no se ha modificado Supabase.";
  }finally{
    legacyHeaderBusy=false;button.disabled=false;
  }
}
$("readLegacyHeaders").addEventListener("click",()=>leerCabecerasAntiguas().catch(error=>{
  if(user)$("legacyHeaderStatus").textContent="No se han podido leer las cabeceras: "+errorText(error);
}));
function renderLoadList(){
  const target=$("loadsList");target.replaceChildren();
  const search=$("loadSearch").value.trim().toLocaleLowerCase("es-ES");
  const records=loads.filter(r=>[r.codigo,r.observaciones,r.ruta,r.matricula,r.repartidor].some(v=>String(v||"").toLocaleLowerCase("es-ES").includes(search)));
  if(!records.length){const p=document.createElement("p");p.className="muted";p.textContent=!loads.length?"No hay cargas publicadas en "+warehouseLabel()+". Comprueba el almacén seleccionado arriba.":"No hay cargas de "+warehouseLabel()+" que coincidan con el filtro. Borra la búsqueda.";target.appendChild(p);return;}
  for(const r of records){
    const b=document.createElement("button");b.type="button";b.className="load-card";
    const a=document.createElement("span"),id=document.createElement("strong"),meta=document.createElement("span");
    id.className="load-title";
    const observaciones=String(r.observaciones||"").replace(/\s+/g," ").trim();
    id.textContent=r.codigo+(observaciones?" - "+observaciones:"");
    meta.className="load-meta";meta.textContent=[apodosEquipo(r.repartidor),r.ruta,r.estado].filter(Boolean).join(" · ")||"Sin datos de ruta";
    const plate=document.createElement("span");plate.className="load-plate";
    const plateLabel=document.createElement("span");plateLabel.className="load-plate-label";plateLabel.textContent="MATRÍCULA";
    const plateValue=document.createElement("strong");plateValue.className="load-plate-value";plateValue.textContent=r.matricula||"—";
    plate.append(plateLabel,plateValue);
    const vehicle=document.createElement("span");vehicle.className="load-vehicle";
    const pallets=document.createElement("span");pallets.className="load-pallets";
    const palletsLabel=document.createElement("span");palletsLabel.className="load-pallets-label";palletsLabel.textContent="HUECOS PALÉS";
    const palletsValue=document.createElement("strong");palletsValue.className="load-pallets-value";
    palletsValue.textContent=formatearHuecosPalets(r.huecos_palets_grandes,r.huecos_palets_pequenos,r.huecos_palets_total,r.huecos_palets_europeos);
    pallets.title="Capacidad de huecos del camión: G = grandes, E = europeos, P = pequeños. No representa los palés de esta carga y requiere confirmación.";
    pallets.append(palletsLabel,palletsValue);vehicle.append(plate,pallets);
    const bundles=document.createElement("span");bundles.className="load-bundles";
    // Reutiliza el desglose por unidades de la hoja de preparación.
    const breakdown=desglosarBultos(r.productos);
    bundles.textContent="Bultos desglosados: "+(breakdown.length
      ?breakdown.map(({cantidad,unidad})=>fmt(cantidad)+" "+unidad).join(" · ")
      :"Sin desglose disponible");
    // Total únicamente de líneas válidas, calculado sobre ese mismo desglose.
    // Nunca mostrar cero cuando no existe desglose.
    const totalBultos=totalBultosDelDesglose(breakdown);
    // El vehículo ocupa toda la fila: matrícula y huecos caben uno al lado
    // del otro también en móvil, sin competir con el total y el peso.
    a.className="load-card-info";
    a.append(id,meta);
    const summary=document.createElement("span");summary.className="load-card-summary";
    const total=document.createElement("span");total.className="load-bundles-total";
    total.textContent=totalBultos===null?"— bultos":fmt(totalBultos)+" bultos";
    const weight=document.createElement("span");weight.className="load-weight";weight.textContent=fmt(r.peso_kg)+" kg";
    summary.append(total,weight);
    b.append(a,summary,vehicle,bundles);
    b.addEventListener("click",()=>openLoad(r.codigo));
    target.appendChild(b);
  }
}
// Historial de lectura; los datos proceden del mismo RPC con permisos por almacén.
async function refreshHistory(){
  if(!client||!user)return;
  const warehouse=selectedWarehouse,requestUser=user.id;
  historyRows=[];historyReady=false;
  $("historyDownload").disabled=true;$("historyPrint").disabled=true;
  $("historyList").replaceChildren();$("historySummary").replaceChildren();
  status("historyStatusMessage","Cargando el historial autorizado…");
  try{
    const [panel,archivo]=await Promise.all([client.rpc("kontrola_panel_cargas",{p_almacen:warehouse}),client.rpc("kontrola_codigos_archivados",{p_almacen:warehouse})]);
    if(panel.error||archivo.error)throw panel.error||archivo.error;
    if(!validRequest(warehouse,requestUser))return;
    const archivados=new Set((archivo.data||[]).map(r=>r.codigo));
    historyRows=filtrarArchivoLogico((panel.data||[]).map(r=>({...r,archivado:archivados.has(r.codigo)})),{vista:"todas"});historyReady=true;
    renderHistory();
  }catch(error){
    if(!validRequest(warehouse,requestUser))return;
    historyRows=[];historyReady=false;
    status("historyStatusMessage","No se pudo consultar el historial: "+errorText(error),"error");
  }
}
const historyFilters=()=>({fecha:$("historyDate").value,estado:$("historyStatus").value,busqueda:$("historySearch").value});
function filteredHistory(){return filtrarHistorial(historyRows,historyFilters());}
function renderHistory(){
  const filtered=filteredHistory();
  $("historyDownload").disabled=!historyReady||!filtered.length;
  $("historyPrint").disabled=!historyReady||!filtered.length;
  const summary=resumenHistorial(filtered),stats=$("historySummary");stats.replaceChildren();
  for(const [label,value] of [
    ["Cargas",summary.cargas],["Peso total",fmt(summary.pesoKg)+" kg"],
    ["Referencias",fmt(summary.referencias)],["Cerradas",summary.cerradas],
    ["Incidencias pendientes",summary.incidencias]
  ]){
    const fact=document.createElement("div");fact.className="fact";
    const small=document.createElement("small"),strong=document.createElement("b");
    small.textContent=label;strong.textContent=String(value);
    fact.append(small,strong);stats.appendChild(fact);
  }
  const list=$("historyList");list.replaceChildren();
  status("historyStatusMessage",filtered.length===historyRows.length
    ?filtered.length+" carga(s) del almacén seleccionado."
    :filtered.length+" de "+historyRows.length+" carga(s) según los filtros.");
  if(!filtered.length){
    const empty=document.createElement("p");empty.className="muted";
    empty.textContent=historyRows.length?"No hay cargas que coincidan con los filtros.":"Todavía no hay cargas publicadas en este almacén.";
    list.appendChild(empty);return;
  }
  for(const load of filtered){
    const button=document.createElement("button");button.type="button";button.className="load-card";
    const left=document.createElement("span"),title=document.createElement("strong"),details=document.createElement("span");
    title.className="load-title";title.textContent=String(load.codigo||"Sin código");
    details.className="load-meta";
    details.textContent=[formatoFechaCarga(load.fecha),load.estado,load.ruta,apodosEquipo(load.repartidor),load.matricula]
      .filter(Boolean).join(" · ");
    left.append(title,details);
    const weight=document.createElement("span");weight.className="load-weight";
    weight.textContent=fmt(load.peso_kg)+" kg";
    button.append(left,weight);
    button.addEventListener("click",()=>openLoad(load.codigo,{
      source:historyRows,returnTo:"cargasHistoryView",readOnly:true
    }));
    list.appendChild(button);
  }
}
for(const id of ["historyDate","historyStatus","historySearch"]){
  $(id).addEventListener("input",renderHistory);
}
$("historyClear").addEventListener("click",()=>{
  $("historyDate").value="";$("historyStatus").value="";$("historySearch").value="";
  renderHistory();
});
$("historyRefresh").addEventListener("click",()=>refreshHistory().catch(()=>{}));
$("historyDownload").addEventListener("click",()=>{
  if(!historyReady||!historyRows.length)return;
  const records=filteredHistory();if(!records.length)return;
  const text=csvHistorial(records,selectedWarehouse);
  const blob=new Blob([text],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob),link=document.createElement("a");
  link.href=url;link.download="KONTROLA_Cargas_"+selectedWarehouse+"_"+(historyFilters().fecha||"historial")+".csv";
  document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$("historyPrint").addEventListener("click",()=>{
  if(!historyReady||!historyRows.length)return;
  const records=filteredHistory();if(!records.length)return;
  $("reportPaper").innerHTML=htmlResumenHistorial(records,{
    almacen:warehouses.find(w=>w.codigo===selectedWarehouse)?.nombre||selectedWarehouse,...historyFilters()
  });
  $("reportTitle").textContent="Resumen de cargas · "+selectedWarehouse;
  $("reportView").hidden=false;document.body.classList.add("report-open");window.scrollTo(0,0);
});

$("historyWarehouse").addEventListener("change",event=>selectWarehouse(event.target.value,"history").catch(err=>status("historyStatusMessage",errorText(err),"error")));

$("loadSearch").addEventListener("input",renderLoadList);
$("reloadLoads").addEventListener("click",()=>refreshLoads().catch(()=>{}));
function openLoadsMenu(parent="homeView",mode="preparacion"){
  if(!switchView("loadsView"))return;
  loadsParent=parent;loadsMode=mode;
  $("loadSearch").value="";
  $("legacyHeaderStatus").textContent="";
  $("loadsHeading").textContent=mode==="consulta"?"Consulta de cargas":"Preparación de cargas";
  $("loadsDescription").textContent=mode==="consulta"
    ?"Modo de solo lectura: consulta la mercancía y los PDF sin modificar los tiempos de preparación."
    :"Al abrir una carga publicada se comprobarán los huecos del camión antes de iniciar la preparación. Para consultar sin iniciar, utiliza Control de Cargas → Consultar cargas.";
  refreshLoads().catch(()=>{});
}
function openControlFlujos(){switchView("controlCargasFlujosView");}
function openReviewMenu(parent="homeView"){
  if(!switchView("reviewLoadsView"))return;
  reviewLoadsParent=parent;
  const state=resetJornada();jornadaFecha=state.fecha;$("reviewSearch").value=state.busqueda;
  refreshReviewLoads().catch(()=>{});
}
function openControlRecepcion(){
  if(!switchView("controlRecepcionView"))return;
  refreshControlRecepcion().catch(()=>{});
}
function openHistoryFrom(parent){
  historyParent=parent;
  if(switchView("cargasHistoryView"))refreshHistory().catch(()=>{});
}
async function refreshControlRecepcion(){
  if(!client||!user)return;
  const warehouse=selectedWarehouse,userId=user.id;
  $("recepcionStatus").textContent="Consultando pendientes del almacén autorizado…";
  $("recepcionList").replaceChildren();recepcionRows=[];
  const {data,error}=await client.rpc("kontrola_panel_cargas",{p_almacen:warehouse});
  if(!validRequest(warehouse,userId))return;
  if(error){$("recepcionStatus").textContent="No se pueden recuperar las cargas: "+errorText(error);return;}
  recepcionRows=pendientesRecepcion(data||[],{almacen:warehouse});
  const note=$("recepcionStatus");note.textContent=recepcionRows.length+" pendiente(s) consultables en "+warehouseLabel()+". "+(RECEPCION_LAB?"Cierre sintético habilitado, sin escrituras empresariales.":"No se ha registrado ninguna recepción.");
  const list=$("recepcionList");list.replaceChildren();
  if(!recepcionRows.length){const p=document.createElement("p");p.className="muted";p.textContent="No se han encontrado pendientes con los estados disponibles. El historial conserva el resto de cargas.";list.appendChild(p);return;}
  for(const load of recepcionRows){
    const b=document.createElement("button");b.type="button";b.className="load-card";
    const text=document.createElement("span"),title=document.createElement("strong"),meta=document.createElement("span");
    title.className="load-title";title.textContent=load.codigo;
    meta.className="load-meta";
    meta.textContent="Carga: "+(fechaCargaAcreditada(load)||"sin fecha acreditada")+
      " · Recepción: "+(fechaRecepcionAcreditada(load)||"sin fecha acreditada")+
      " · Estado: "+(load.estado||"no acreditado")+
      " · Incidencias pendientes: "+Math.max(0,Number(load.incidencias_pendientes)||0);
    text.append(title,meta);b.append(text);
    b.addEventListener("click",()=>{if(RECEPCION_LAB)labRecepcionUi.open(load.codigo);else openLoad(load.codigo,{source:recepcionRows,returnTo:"controlRecepcionView",readOnly:true});});
    list.appendChild(b);
  }
}
async function openAdminMenu(parent="homeView"){
  if(profile?.rol!=="administrador"||!switchView("adminView"))return;
  adminParent=parent;
  await adminController.open().catch(error=>global(errorText(error),"error"));
}
$("openPreparation").addEventListener("click",()=>switchView("preparacionMenuView"));
$("preparacionCargas").addEventListener("click",()=>{void openPrueba3Cargas("preparacionMenuView");});
$("backFromPreparacionR5").addEventListener("click",()=>switchView("preparacionMenuView"));
$("preparacionR5Fullscreen").addEventListener("click",()=>{
  const frame=$("preparacionR5Frame");
  if(!frame?.dataset.scope)return;
  if(typeof frame.requestFullscreen==="function")frame.requestFullscreen().catch(()=>{$("preparacionR5Status").textContent="Pantalla completa no disponible en este navegador."});
  else $("preparacionR5Status").textContent="Pantalla completa no disponible en este navegador.";
});
// Única fuente nueva: reutiliza exclusivamente la lectura ya autorizada por PREPARA.
// No consulta stock BC y no llama a RPC/tabla de mutación.
async function refrescarArticulosCargas(){
  if(!client||!user)return;
  const serial=++articulosSerial,warehouse=selectedWarehouse,userId=user.id;
  articulosCargas=[];origenesMovimientos=[];articulosWarehouse=null;
  $("articulosResultados").replaceChildren();$("movimientosResultado").replaceChildren();
  $("articulosEstado").textContent="Consultando artículos de las cargas de "+warehouseLabel()+"…";
  $("movimientosEstado").textContent="Consultando orígenes de las cargas…";
  try{
    const [panel,archivo]=await Promise.all([
      client.rpc("kontrola_panel_cargas_v2",{p_almacen:warehouse}),
      client.rpc("kontrola_codigos_archivados",{p_almacen:warehouse})
    ]);
    if(!validRequest(warehouse,userId)||serial!==articulosSerial)return;
    if(panel.error||archivo.error)throw panel.error||archivo.error;
    const archived=new Set((archivo.data||[]).map(r=>r.codigo));
    const permitted=filtrarArchivoLogico((panel.data||[]).map(r=>({...r,archivado:archived.has(r.codigo)})),{vista:"activas"});
    articulosCargas=articulosDeCargas(permitted,warehouse);
    origenesMovimientos=ubicacionesEnCargas(articulosCargas);
    articulosWarehouse=warehouse;
    $("articulosEstado").textContent=articulosCargas.length+" líneas de artículos en cargas visibles de "+warehouseLabel()+". No representan stock.";
    $("movimientosEstado").textContent=origenesMovimientos.length+" referencias/ubicaciones consultables. Los movimientos no se ejecutan.";
    renderConsultaArticulos();renderOrigenesMovimiento();
  }catch(error){
    if(!validRequest(warehouse,userId)||serial!==articulosSerial)return;
    articulosCargas=[];origenesMovimientos=[];articulosWarehouse=null;
    $("articulosEstado").textContent="No se pudo consultar artículos: "+errorText(error);
    $("movimientosEstado").textContent="No se pudieron cargar orígenes: "+errorText(error);
    renderOrigenesMovimiento();
  }
}
async function abrirFichaArticulo(product){
  if(!client)return;
  try{
    const {crearFichaArticulo}=await import("./ficha-articulo.mjs");
    await crearFichaArticulo({client,almacen:selectedWarehouse||"COR_01_COR"})(product);
  }catch(error){global("No se pudo abrir la ficha: "+errorText(error),"error");}
}
// Clientes de cada resultado, según los PDF de facturas guardados en el servidor. Espera a que se deje
// de escribir y descarta la respuesta si la búsqueda ya ha cambiado.
let clientesSerial=0;
async function pintarClientes(filas){
  const serial=++clientesSerial,warehouse=selectedWarehouse,userId=user?.id;
  if(!client||!filas.length)return;
  await new Promise(resolve=>setTimeout(resolve,300));
  if(serial!==clientesSerial)return;
  let datos=null,fallo="";
  try{datos=await consultarClientes({client,almacen:warehouse,filas:filas.map(f=>f.r)});}
  catch(error){fallo="Clientes: no se pudieron consultar ("+errorText(error)+").";}
  if(serial!==clientesSerial||!validRequest(warehouse,userId))return;
  for(const {r,caja} of filas){
    const porSku=datos?.get(r.carga);
    const {aviso,lineas}=fallo?{aviso:fallo,lineas:[]}:textoClientes(porSku&&(porSku.get(r.sku)||[]),cantidadEnCarga(articulosCargas,r),r.unidad);
    caja.replaceChildren();
    for(const c of lineas){
      const p=document.createElement("span");p.className="prepara-cliente";
      const nombre=document.createElement("b");nombre.textContent=c.nombre;
      p.append(nombre," · "+c.cantidad);
      if(c.telefono){
        const tel=document.createElement("a");tel.href="tel:"+c.telefono.replace(/[^+\d]/g,"");tel.textContent=c.telefono;
        p.append(" · ",tel);
      }
      caja.appendChild(p);
    }
    if(aviso){const p=document.createElement("span");p.className="muted";p.textContent=aviso;caja.appendChild(p);}
  }
}
let subiendoFacturas=false;
$("articulosFacturas").addEventListener("change",async()=>{
  const input=$("articulosFacturas"),archivos=[...(input.files||[])];
  if(!archivos.length||subiendoFacturas||!client)return;
  subiendoFacturas=true;input.disabled=true;
  try{
    const r=await subirFacturas({client,almacen:selectedWarehouse,archivos,leerPaginas:leerPaginasPdf,
      confirmar:texto=>window.confirm(texto),progreso:texto=>status("articulosFacturasEstado",texto)});
    status("articulosFacturasEstado",r.texto,r.error?"error":"ok");
    if(r.guardadas)renderConsultaArticulos();
  }catch(error){status("articulosFacturasEstado","No se pudieron subir los PDF: "+errorText(error),"error");}
  finally{subiendoFacturas=false;input.disabled=false;input.value="";}
});
function renderConsultaArticulos(){
  clientesSerial++;
  const list=$("articulosResultados");list.replaceChildren();
  const query=$("articulosBuscar").value.trim();
  if(query.length<2)return;
  if(articulosWarehouse!==selectedWarehouse)return;
  const fecha=$("articulosFecha").value;
  const records=buscarArticulosDeCargas(articulosCargas,query,80,{fecha});
  const summary=document.createElement("p");summary.className="muted";
  summary.textContent=records.length+" coincidencia(s)"+(fecha?" en cargas del "+formatoFechaCarga(fecha):" en todas las fechas")+(records.length===80?" (máximo 80 por búsqueda)":"")+". Cantidades de carga, NO existencias.";
  list.appendChild(summary);
  const hoy=fechaAlmacen(),conClientes=[];
  for(const r of records){
    const div=document.createElement("article");div.className="prepara-resultado";
    const title=document.createElement("strong");title.textContent=r.sku+" · "+(r.descripcion||"Sin descripción");
    const place=document.createElement("span");place.textContent=lugarDeFila({...r,repartidor:apodosEquipo(r.repartidor)},hoy);
    const caja=document.createElement("div");caja.className="prepara-clientes";conClientes.push({r,caja});
    if(r.carga){const espera=document.createElement("span");espera.className="muted";espera.textContent="Buscando clientes…";caja.appendChild(espera);}
    const meta=document.createElement("span");meta.className="muted";
    meta.textContent="Carga "+(r.carga||"—")+(r.fecha?" ("+formatoFechaCarga(r.fecha)+")":"")+" · Cantidad en carga: "+(r.cantidadCarga===null?"No disponible":fmt(r.cantidadCarga))+" "+r.unidad;
    // Ficha de existencias (último inventario de INVENTA, solo lectura), la misma de la verificación.
    const ficha=document.createElement("button");ficha.type="button";ficha.className="secondary prepara-ficha";
    ficha.textContent="Ver ubicaciones y existencias";
    ficha.addEventListener("click",()=>{void abrirFichaArticulo({sku:r.sku,description:r.descripcion,location:r.ubicacion,unit:r.unidad});});
    div.append(title,place,meta,caja,ficha);list.appendChild(div);
  }
  void pintarClientes(conClientes);
}
function renderOrigenesMovimiento(){
  const selector=$("movimientoOrigenArticulo"),prev=selector.value;selector.replaceChildren();
  const placeholder=document.createElement("option");placeholder.value="";placeholder.textContent="Seleccionar referencia y ubicación";selector.appendChild(placeholder);
  for(const r of origenesMovimientos.slice(0,1000)){
    const option=document.createElement("option");option.value=r.key;
    option.textContent=r.sku+" · "+r.ubicacion+" · "+r.descripcion;
    selector.appendChild(option);
  }
  if(origenesMovimientos.some(r=>r.key===prev))selector.value=prev;
}
$("preparacionArticulos").addEventListener("click",()=>{
  if(switchView("preparacionArticulosView")){
    $("articulosBuscar").value="";renderConsultaArticulos();
    if(articulosWarehouse!==selectedWarehouse)refrescarArticulosCargas();
  }
});
$("preparacionMovimientos").addEventListener("click",()=>{
  if(switchView("preparacionMovimientosView")){
    $("movimientoOrigenArticulo").value="";$("movimientoDestino").value="";$("movimientoCantidad").value="";
    $("movimientosResultado").replaceChildren();
    if(articulosWarehouse!==selectedWarehouse)refrescarArticulosCargas();
  }
});
const informeLacteos=mountInformeLacteos({$,getClient:()=>client,imprimirHtml:imprimirEnMarco,esIosInstalada});
const etiquetasCarga=mountEtiquetasCarga({$,alLeer:informeLacteos.leer,alTerminar:informeLacteos.guardar});
$("preparacionEtiquetas").addEventListener("click",()=>{if(switchView("preparacionEtiquetasView")){etiquetasCarga.reiniciar();void informeLacteos.abrir();}});
$("backFromPreparacionEtiquetas").addEventListener("click",()=>switchView("preparacionMenuView"));
$("articulosBuscar").addEventListener("input",renderConsultaArticulos);
$("articulosActualizar").addEventListener("click",()=>refrescarArticulosCargas());
// Filtro por fecha de carga: arranca en el día de trabajo (como «Hoy» del panel de cargas).
$("articulosFecha").value=diaDeTrabajo();
$("articulosFecha").addEventListener("change",renderConsultaArticulos);
$("articulosFechaHoy").addEventListener("click",()=>{$("articulosFecha").value=diaDeTrabajo();renderConsultaArticulos();});
$("articulosFechaTodas").addEventListener("click",()=>{$("articulosFecha").value="";renderConsultaArticulos();});
$("movimientosConsultarOrigenes").addEventListener("click",()=>refrescarArticulosCargas());
for(const id of ["movimientoOrigenArticulo","movimientoDestino","movimientoCantidad"]){
  $(id).addEventListener("input",()=>$("movimientosResultado").replaceChildren());
}
$("movimientosVistaPrevia").addEventListener("click",()=>{
  const panel=$("movimientosResultado");panel.replaceChildren();
  if(articulosWarehouse!==selectedWarehouse){
    $("movimientosEstado").textContent="No hay artículos consultables para el almacén actual. Actualiza orígenes.";return;
  }
  const result=validarVistaPreviaMovimiento({
    origenKey:$("movimientoOrigenArticulo").value,
    destino:$("movimientoDestino").value,
    cantidad:$("movimientoCantidad").value
  },origenesMovimientos);
  if(!result.ok){$("movimientosEstado").textContent=result.errores.join(" ");return;}
  const p=result.propuesta;
  $("movimientosEstado").textContent="Borrador validado localmente. No se han comprobado existencias ni enviado órdenes.";
  panel.textContent="VISTA PREVIA · NO EJECUTADA\nReferencia: "+p.referencia+"\nDescripción: "+p.descripcion+
    "\nOrigen: "+p.origen+"\nDestino: "+p.destino+"\nCantidad propuesta: "+fmt(p.cantidad)+
    "\n"+p.advertencia;
});
$("backFromPreparacionArticulos").addEventListener("click",()=>switchView("preparacionMenuView"));
$("backFromPreparacionMovimientos").addEventListener("click",()=>switchView("preparacionMenuView"));
// Acceso directo al Control de Cargas PRUEBA_3 en el panel oficial de VISURA.
// El módulo usa almacenamiento local por usuario, sin transferir PDF a Supabase.
// Origen desde el que se abrió Hojas de carga, para que «Volver» regrese allí.
// Envía a la pantalla de Preparación el estado de control que guarda el servidor (solo lectura).
async function enviarEstadosCargasPrueba3(){
  const frame=$("prueba3Frame");
  if(!frame?.contentWindow||!client||!user)return;
  try{
    const {data,error}=await client.from("kontrola_cargas").select("codigo,estado").limit(1000);
    if(error)throw error;
    const estados=Object.fromEntries((data||[]).map(row=>[row.codigo,row.estado]));
    frame.contentWindow.postMessage({type:"kontrola-estados",estados},location.origin);
  }catch(error){console.warn("No se han podido leer los estados de control:",error?.message||error);}
  await enviarCargasPublicadasPrueba3();
}
// Envía a Preparación las cargas publicadas del almacén, para que todos los dispositivos vean la misma lista.
async function enviarCargasPublicadasPrueba3(){
  const frame=$("prueba3Frame");
  if(!frame?.contentWindow||!client||!user)return;
  const almacen=selectedWarehouse;
  try{
    const [panel,archivo]=await Promise.all([
      client.rpc("kontrola_panel_cargas_v2",{p_almacen:almacen}),
      client.rpc("kontrola_codigos_archivados",{p_almacen:almacen})
    ]);
    if(panel.error)throw panel.error;
    if(archivo.error)throw archivo.error;
    const {data:huellas,error:errorHuellas}=await client.from("kontrola_cargas").select("codigo,documento_hash").eq("almacen",almacen);
    if(errorHuellas)throw errorHuellas;
    const huellaDe=new Map((huellas||[]).map(r=>[r.codigo,r.documento_hash]));
    const archivadas=new Set((archivo.data||[]).map(r=>r.codigo));
    const cargas=(panel.data||[])
      .filter(r=>!archivadas.has(r.codigo)&&huellaDe.has(r.codigo))
      .map(r=>({codigo:r.codigo,documento_hash:huellaDe.get(r.codigo),fecha:r.fecha||"",matricula:r.matricula||"",ruta:r.ruta||"",repartidor:r.repartidor||"",peso_kg:r.peso_kg??null,referencias:r.referencias??null}));
    frame.contentWindow.postMessage({type:"kontrola-cargas-publicadas",almacen,cargas},location.origin);
  }catch(error){console.warn("No se han podido leer las cargas publicadas:",error?.message||error);}
}
// Publica en el servidor el PDF importado en Preparación (decisión 000 CP000-050).
// Solo responsable o administración; la comprobación final la hace la base de datos.
async function publicarPdfPreparacion({name,bytes,parsed}){
  if(!client||!user)throw new Error("Sesión no disponible");
  if(!["responsable","administrador"].includes(profile?.rol))throw new Error("Solo responsable o administración puede publicar desde Preparación");
  return publicarPdfEnServidor({client,bucket:PDF_BUCKET,name,bytes,parsed});
}
window.addEventListener("message",event=>{
  if(event.source!==$("prueba3Frame")?.contentWindow)return;
  if(event.data?.type==="kontrola-pedir-estados")void enviarEstadosCargasPrueba3();
  // Altura del marco: la página principal es la única que se desplaza; con un detalle abierto, el marco ocupa la pantalla.
  if(event.data?.type==="kontrola-altura"){
    const frame=$("prueba3Frame");
    if(frame&&Number.isFinite(event.data.height)){
      frame.style.minHeight="0";frame.style.maxHeight="none";
      frame.style.height=event.data.overlay?"calc(100dvh - 140px)":Math.max(400,Math.ceil(event.data.height))+"px";
    }
  }
  if(event.data?.type==="kontrola-importar-pdf"){
    const frame=$("prueba3Frame");
    const responder=mensaje=>frame.contentWindow?.postMessage({type:"kontrola-importacion-resultado",...mensaje},location.origin);
    publicarPdfPreparacion(event.data).then(
      resultado=>responder({ok:true,...resultado}),
      error=>responder({ok:false,error:String(error?.message||error)})
    );
  }
});
$("prueba3Frame").addEventListener("load",()=>void enviarEstadosCargasPrueba3());
let prueba3Parent="homeView";
async function openPrueba3Cargas(parent="homeView"){
  const accountId=user?.id;
  if(!accountId||!switchView("cargasMenuView"))return;
  prueba3Parent=parent==="preparacionMenuView"?"preparacionMenuView":"homeView";
  const fromPrep=prueba3Parent==="preparacionMenuView";
  $("backFromCargasMenu").textContent=fromPrep?"← Volver a Preparación":"← Volver al inicio";
  $("cargasMenuEyebrow").textContent=fromPrep?"VISURA PREPARA / PREPARACIÓN":"VISURA PREPARA / CONTROL DE CARGAS";
  $("cargasMenuTitle").textContent=fromPrep?"Preparación de cargas":"Control de Cargas";
  try{
    const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(accountId));
    if(user?.id!==accountId||$("cargasMenuView").hidden)return;
    const scope=Array.from(new Uint8Array(digest).slice(0,12),n=>n.toString(16).padStart(2,"0")).join("");
    // iPhone/iPad: abrir PRUEBA_3 directamente en el mismo origen, sin doble scroll.
    if(/iPhone|iPad|iPod/.test(navigator.userAgent)){
      const standalone=new URL("./control-cargas-prueba3.html",location.href);
      standalone.searchParams.set("visura_scope",scope);
      standalone.searchParams.set("modo",fromPrep?"preparacion":"control");
      window.location.assign(standalone.href);
      return;
    }
    const frame=$("prueba3Frame");
    const modo=fromPrep?"preparacion":"control";
    if(frame.dataset.scope!==scope||frame.dataset.modo!==modo){
      frame.dataset.scope=scope;frame.dataset.modo=modo;
      frame.src="./control-cargas-prueba3.html?visura_scope="+scope+"&modo="+modo;
    }
    void enviarEstadosCargasPrueba3();
  }catch(error){global("Error al abrir Control de Cargas: "+String(error?.message||error),"error");}
}
// Motor PRUEBA_3 R5: usa la envoltura R7 existente, con el MISMO ámbito
// usuario+almacén que Administración. No copia ni modifica el almacén local P3.
async function openR5Print(){
  const accountId=user?.id,warehouse=selectedWarehouse;
  if(!accountId||!warehouse||!switchView("preparacionR5View"))return;
  const frame=$("preparacionR5Frame"),statusNode=$("preparacionR5Status");
  statusNode.textContent="Preparando motor R5 para "+warehouseLabel()+"…";
  try{
    const digest=await crypto.subtle.digest("SHA-256",
      new TextEncoder().encode("visura-prepara-r7:"+accountId+":"+warehouse));
    if(user?.id!==accountId||selectedWarehouse!==warehouse||$("preparacionR5View").hidden)return;
    const scope=Array.from(new Uint8Array(digest).slice(0,12),n=>n.toString(16).padStart(2,"0")).join("");
    if(frame.dataset.scope!==scope){
      frame.dataset.scope=scope;
      frame.onload=()=>{
        if(frame.dataset.scope===scope&&user?.id===accountId&&selectedWarehouse===warehouse)
          statusNode.textContent="Motor PRUEBA_3 R5 cargado. Datos locales aislados para "+warehouseLabel()+". Sin sincronización entre equipos.";
      };
      frame.onerror=()=>{
        if(frame.dataset.scope===scope)statusNode.textContent="No se ha podido abrir el motor PRUEBA_3 R5 LAB.";
      };
      frame.src="./lab/visura-prepara-impresion-r5.html?visura_scope="+scope;
    }else{
      statusNode.textContent="Motor PRUEBA_3 R5 ya cargado para "+warehouseLabel()+". Los registros siguen en almacenamiento local.";
    }
  }catch(error){
    statusNode.textContent="Error al abrir PRUEBA_3 R5: "+String(error?.message||error);
  }
}
async function openChecklist(){
 const accountId=user?.id;
 if(!accountId||!switchView("controlChecklistView"))return;
 try{
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(accountId));
  if(user?.id!==accountId||$("controlChecklistView").hidden)return;
  const scope="_visura_"+Array.from(new Uint8Array(digest).slice(0,12),n=>n.toString(16).padStart(2,"0")).join("");
  const {createChecklistUI}=await import("./control-cargas-checklist-ui.mjs");
  // Control de incidencias de recepción: solo con sesión real de Supabase.
  let incidencias=null;
  if(client&&profile?.rol){
   try{
    const {createIncidenciasController}=await import("./incidencias-recepcion-ui.mjs");
    incidencias=createIncidenciasController({client,perfil:profile,userId:accountId});
   }catch{incidencias=null;}
  }
  if(user?.id!==accountId||$("controlChecklistView").hidden)return;
  checklistUi?.clear?.();
  // Estado de preparación del panel de hojas de carga (solo lectura): una carga asignada sale «Iniciada».
  const preparacion=client?async()=>{
   const {data,error}=await client.from("visura_p3_cargas").select("codigo,pdf_hash,estado,operario_id,operario_nombre").eq("almacen","COR_01_COR").limit(2000);
   if(error)throw error;return data||[];
  }:null;
  // Lo que se empieza en Control de Cargas sale iniciado en el panel (con el operario elegido).
  let iniciarEnPanel=null;
  // Preparador obligatorio para verificar y registro de errores de preparación (0.3.108).
  let elegirPreparador=null,errores=null;
  if(client){const m=await import("./control-cargas-iniciar-panel.mjs");iniciarEnPanel=m.crearInicioPanel({client});elegirPreparador=m.crearElegirPreparador({client});
   const {crearErrores}=await import("./errores-preparacion.mjs");errores=crearErrores({client,storage:localStorage,scope,avisar:t=>global(t,"error")});}
  if(user?.id!==accountId||$("controlChecklistView").hidden)return;
  // Verificación física compartida entre móviles (lo marcado se guarda también en el servidor).
  let verificacion=null;
  if(client){const {crearSyncVerificacion}=await import("./control-cargas-verificacion-sync.mjs");verificacion=crearSyncVerificacion({client,storage:localStorage,scope});}
  // Cargas publicadas en el servidor (con sus productos): cualquier móvil las ve sin abrir el panel.
  let servidor=null;
  if(client){
   const [{crearLectorServidor},{crearCompletadorCabeceras},{leerPaginasPdf}]=await Promise.all([import("./control-cargas-servidor.mjs"),import("./cabecera-pdf.mjs"),import("./pdf.mjs")]);
   // Destino (Coruña/Ferrol), repartidor y observaciones leídos del PDF del servidor si nadie los ha subido aún.
   servidor=crearLectorServidor({client,completador:crearCompletadorCabeceras({client,storage:localStorage,leerPaginas:leerPaginasPdf})});
  }
  if(user?.id!==accountId||$("controlChecklistView").hidden)return;
  // Ficha de artículo (ubicaciones y existencias del último inventario de INVENTA): solo lectura.
  let fichaArticulo=null,nombres=null;
  if(client){
   // Nombres escritos por el administrador: los ven todos, solo él los cambia.
   const [{crearFichaArticulo},{crearNombres}]=await Promise.all([import("./ficha-articulo.mjs"),import("./nombres-articulo.mjs")]);
   nombres=crearNombres({client,storage:localStorage,editable:profile?.rol==="administrador"});
   fichaArticulo=crearFichaArticulo({client,nombres});
  }
  if(user?.id!==accountId||$("controlChecklistView").hidden)return;
  // Fotos al revisar la carga (voluntarias): en el servidor, visibles en todos los aparatos.
  let fotos=null;
  if(client){const {crearFotos}=await import("./fotos-carga.mjs");fotos=crearFotos({client,userId:accountId,revisor:["responsable","administrador"].includes(profile?.rol),avisar:t=>global(t,"error")});}
  if(user?.id!==accountId||$("controlChecklistView").hidden)return;
  const archivadas=await (await import("./almacen-cargas.mjs")).cargasArchivadas(scope);
  if(user?.id!==accountId||$("controlChecklistView").hidden)return;
  checklistUi=createChecklistUI($("controlChecklistRoot"),scope,localStorage,{incidencias,preparacion,iniciarEnPanel,verificacion,fichaArticulo,servidor,errores,elegirPreparador,fotos,archivadas,nombres});
 }catch(error){global("No se pudo abrir la verificación: "+String(error?.message||error),"error");}
}
$("openReview").addEventListener("click",()=>{void openChecklist();});
$("backFromCargasMenu").addEventListener("click",()=>switchView(prueba3Parent));
$("backFromChecklist").addEventListener("click",()=>{
  if(checklistUi?.back?.())return;
  switchView("homeView");
});
$("openCargas").addEventListener("click",()=>{void openPrueba3Cargas();});
$("cargasFlujosLegacy").addEventListener("click",()=>openControlFlujos());
$("prueba3Fullscreen").addEventListener("click",()=>{
  const frame=$("prueba3Frame");
  if(!frame?.dataset.scope)return;
  if(typeof frame.requestFullscreen==="function")
    frame.requestFullscreen().catch(()=>global("Pantalla completa no disponible.","error"));
  else global("Pantalla completa no disponible.","error");
});
$("controlEnPreparacion").addEventListener("click",()=>openReviewMenu("controlCargasFlujosView"));
$("controlEnRecepcion").addEventListener("click",()=>openControlRecepcion());
let matriculas=null;
$("openMatriculas").addEventListener("click",()=>{
  if(profile?.rol!=="administrador"||!switchView("matriculasView"))return;
  matriculas??=montarMatriculas({raiz:$("matriculasRoot"),contexto:()=>({client,almacen:"COR_01_COR"}),textoError:errorText});
  void matriculas.abrir();
});
$("backFromMatriculas").addEventListener("click",()=>switchView("homeView"));
// Pedidos de entrega por cliente (Jose, 31/12): primero lo prueba él; los repartidores, más adelante.
$("openPedidos").addEventListener("click",()=>{
  if(profile?.rol==="administrador"&&client&&switchView("pedidosView"))abrirPedidos();
});
function abrirPedidos(){
  const almacen=esRepartidor()?profile.almacen:"COR_01_COR";
  pedidos??=montarPedidos({raiz:$("pedidosRoot"),textoError:errorText,precargar:esRepartidor(),
    alCambiar:enRaiz=>{pedidosEnRaiz=enRaiz;if(esRepartidor()&&!$("pedidosView").hidden)$("globalBack").hidden=enRaiz;},
    contexto:()=>({client,almacen,storage:localStorage,usuario:user.id,nombres:crearNombres({client,storage:localStorage,almacen})}),
    subir:esRepartidor()?null:(archivos,progreso)=>subirFacturas({client,almacen:"COR_01_COR",archivos,leerPaginas:leerPaginasPdf,confirmar:texto=>window.confirm(texto),progreso})});
  void pedidos.abrir();
}
$("backFromPedidos").addEventListener("click",()=>{if(!pedidos?.atras())switchView("homeView");});
$("backFromControlFlujos").addEventListener("click",()=>switchView("homeView"));
$("backFromControlRecepcion").addEventListener("click",()=>switchView("controlCargasFlujosView"));
$("resetReviewDay").addEventListener("click",()=>{
  const state=resetJornada();jornadaFecha=state.fecha;$("reviewSearch").value=state.busqueda;
  refreshReviewLoads().catch(()=>{});
});
$("reviewHistory").addEventListener("click",()=>openHistoryFrom("reviewLoadsView"));
$("recepcionHistorial").addEventListener("click",()=>openHistoryFrom("controlRecepcionView"));
$("reloadControlRecepcion").addEventListener("click",()=>refreshControlRecepcion().catch(()=>{}));
$("recepcionIncidenciasAdmin").addEventListener("click",()=>{if(profile?.rol==="administrador")openAdminMenu("controlRecepcionView");});

$("cargasConsultar").addEventListener("click",()=>openLoadsMenu("cargasMenuView","consulta"));
$("cargasPreparar").addEventListener("click",()=>openLoadsMenu("cargasMenuView"));
$("cargasVerificar").addEventListener("click",()=>openReviewMenu("cargasMenuView"));
$("cargasHistorial").addEventListener("click",()=>openHistoryFrom("cargasMenuView"));
$("backFromHistory").addEventListener("click",()=>switchView(historyParent));
$("cargasAdministrar").addEventListener("click",()=>openAdminMenu("cargasMenuView"));
$("cargasImportar").addEventListener("click",()=>openAdminMenu("cargasMenuView"));
$("importLoadsShortcut").addEventListener("click",()=>openAdminMenu("loadsView"));
$("openAdmin").addEventListener("click",()=>openAdminMenu("homeView"));
$("backFromLoads").addEventListener("click",()=>switchView(loadsParent));
$("backFromReviewLoads").addEventListener("click",()=>switchView(reviewLoadsParent));
$("openSettings").addEventListener("click",()=>switchView("settingsView"));
$("goHome").addEventListener("click",()=>switchView("homeView"));
document.querySelectorAll("[data-back='home']").forEach(b=>b.addEventListener("click",()=>switchView("homeView")));
$("backToLoads").addEventListener("click",()=>switchView(detailBackView));
$("backToReviewLoads").addEventListener("click",()=>switchView("reviewLoadsView"));
// 0.3.93: en ordenador y tablet el panel de cargas va dentro de un marco. El «← Volver» de arriba
// cierra primero la pantalla abierta del panel (carga, listado, estadísticas) y solo si no hay
// ninguna vuelve al menú anterior. Si el panel no contesta, se vuelve al menú como antes.
let esperaAtrasPanel=null;
function volverDesdePanelCargas(){
  const frame=$("prueba3Frame");
  if(!frame?.contentWindow||!frame.dataset.scope){switchView(prueba3Parent);return;}
  clearTimeout(esperaAtrasPanel);
  esperaAtrasPanel=setTimeout(()=>{esperaAtrasPanel=null;switchView(prueba3Parent);},400);
  frame.contentWindow.postMessage({type:"visura-atras"},location.origin);
}
window.addEventListener("message",event=>{
  if(event.origin!==location.origin||event.source!==$("prueba3Frame")?.contentWindow)return;
  if(event.data?.type!=="visura-atras-respuesta"||esperaAtrasPanel===null)return;
  clearTimeout(esperaAtrasPanel);esperaAtrasPanel=null;
  if(!event.data.cerrada)switchView(prueba3Parent);
});
$("globalBack").addEventListener("click",()=>{
  const view=document.querySelector("#shell .view:not([hidden])")?.id;
  const backButtons={
    controlChecklistView:"backFromChecklist",
    controlHorarioView:"backFromControlHorario",
    preparacionArticulosView:"backFromPreparacionArticulos",
    preparacionMovimientosView:"backFromPreparacionMovimientos",
    preparacionEtiquetasView:"backFromPreparacionEtiquetas",
    cargasHistoryView:"backFromHistory",
    controlCargasFlujosView:"backFromControlFlujos",
    controlRecepcionView:"backFromControlRecepcion",
    recepcionCierreLabView:"labVolverRecepcion",
    matriculasView:"backFromMatriculas",
    pedidosView:"backFromPedidos",
    loadsView:"backFromLoads",
    detailView:"backToLoads",
    reviewLoadsView:"backFromReviewLoads",
    reviewDetailView:"backToReviewLoads"
  };
  if(view==="cargasMenuView")volverDesdePanelCargas();
  else if(view==="preparacionMenuView"||view==="settingsView")switchView("homeView");
  else if(view==="adminView")switchView(adminParent);
  else if(backButtons[view])$(backButtons[view]).click();
});
function stopPreparationClock(){
  if(prepTimerId!==null){clearInterval(prepTimerId);prepTimerId=null;}
}
function formatPreparationDuration(start,end=Date.now()){
  const began=new Date(start).getTime();
  const ended=typeof end==="number"?end:new Date(end).getTime();
  if(!Number.isFinite(began)||!Number.isFinite(ended))return "—";
  const seconds=Math.max(0,Math.floor((ended-began)/1000));
  const hours=String(Math.floor(seconds/3600)).padStart(2,"0");
  const minutes=String(Math.floor(seconds%3600/60)).padStart(2,"0");
  return hours+":"+minutes+":"+String(seconds%60).padStart(2,"0");
}
function renderPreparationClock(){
  const clock=$("prepClock");
  if(currentReadOnly||!current||!current.preparacion_inicio){clock.hidden=true;return;}
  clock.hidden=false;
  if(currentPreparation?.active)clock.textContent="Tiempo de preparación · "+formatPreparationDuration(current.preparacion_inicio);
  else if(currentPreparation?.finalized&&current.preparacion_fin)
    clock.textContent="Tiempo de preparación finalizado · "+formatPreparationDuration(current.preparacion_inicio,current.preparacion_fin);
  else clock.hidden=true;
}
function startPreparationClock(){
  stopPreparationClock();
  renderPreparationClock();
  if(currentPreparation?.active)prepTimerId=setInterval(()=>{
    if(!document.hidden)renderPreparationClock();
  },1000);
}
async function startCurrentPreparation(){
  if(busy||!current||currentReadOnly||currentPreparation?.active||currentPreparation?.finalized||current.estado==="cerrada")return;
  if(assessment().estado!=="viable"){
    $("prepStatus").textContent="Antes de iniciar, comprueba que el camión dispone de huecos suficientes para esta carga.";
    return;
  }
  const code=current.codigo,requestUser=user?.id;
  busy=true;$("startPreparation").disabled=true;
  $("prepStatus").textContent="Iniciando automáticamente la preparación con hora del servidor…";
  global("Registrando el inicio de "+code+" en Supabase…");
  try{
    const {data,error}=await client.rpc("kontrola_iniciar_preparacion",{p_codigo:code,p_request_id:crypto.randomUUID()});
    if(error)throw error;
    if(user?.id!==requestUser||current?.codigo!==code)return;
    const result=Array.isArray(data)?data[0]:data;
    if(!result?.inicio)throw Error("El servidor no ha confirmado la hora de inicio.");
    // Las cargas finalizadas no vuelven a abrirse ni crean relojes nuevos.
    if(current.preparacion_fin){
      currentPreparation={active:false,finalized:true};
      $("prepStatus").textContent="Esta preparación ya estaba finalizada.";
      visible($("startPreparation"),false);
      return;
    }
    currentPreparation={active:true,finalized:false};
    current.preparador_id=requestUser;current.preparacion_inicio=result.inicio;current.estado="preparacion_en_curso";
    visible($("startPreparation"),false);visible($("finishPreparation"),true);
    $("prepStatus").className="info-bar";
    $("prepStatus").textContent="Preparación activa. Inicio registrado por el servidor; el tiempo continúa al salir de esta pantalla.";
    startPreparationClock();
    global("Preparación de "+code+" iniciada correctamente.","success");
    refreshOperatorDashboard().catch(()=>{});
  }catch(error){
    if(user?.id!==requestUser||current?.codigo!==code)return;
    $("prepStatus").className="info-bar warning";
    $("prepStatus").textContent="No se pudo iniciar la preparación. No se ha confirmado ningún cambio en el servidor.";
    $("startPreparation").textContent="Reintentar inicio de preparación";
    visible($("startPreparation"),true);
    global("No se pudo iniciar "+code+": "+errorText(error),"error");
  }finally{busy=false;$("startPreparation").disabled=false;}
}

const truckInputs=["truckCapacityTotal","truckCapacityG","truckCapacityP","truckPreviousTotal","truckPreviousG",
  "truckPreviousP","truckCurrentTotal","truckCurrentG","truckCurrentP"];
const truckKey=()=>user&&current?user.id+"|"+current.almacen+"|"+current.codigo:"";
function assessment(){
  return evaluarHuecosCamion({
    modo:$("truckCapacityMode").value,segundoTipo:$("truckSecondKind").value,previas:$("truckPreviousChoice").value,
    capacidadTotal:$("truckCapacityTotal").value,capacidadG:$("truckCapacityG").value,
    capacidadP:$("truckCapacityP").value,
    anterioresTotal:$("truckPreviousTotal").value,anterioresG:$("truckPreviousG").value,
    anterioresP:$("truckPreviousP").value,
    actualTotal:$("truckCurrentTotal").value,actualG:$("truckCurrentG").value,
    actualP:$("truckCurrentP").value
  });
}
function renderTruckAssessment(){
  const bySize=$("truckCapacityMode").value==="desglose";
  const previous=$("truckPreviousChoice").value==="si";
  $("truckFieldsTotal").hidden=bySize;
  $("truckFieldsBySize").hidden=!bySize;
  $("truckSecondKindRow").hidden=!bySize;
  const european=$("truckSecondKind").value==="E";
  $("truckCapacityPLabel").textContent=european?"Huecos europeos (E) del camión":"Huecos pequeños (P) del camión";
  $("truckPreviousPLabel").textContent=european?"Europeos ocupados antes":"Pequeños ocupados antes";
  $("truckCurrentPLabel").textContent=european?"Europeos necesarios ahora":"Pequeños necesarios ahora";
  $("truckPreviousTotalRow").hidden=bySize||!previous;
  $("truckPreviousSizeRow").hidden=!bySize||!previous;
  const result=assessment();
  $("truckCapacityResult").className="truck-result "+result.estado;
  $("truckCapacityResult").textContent=result.detalle+(result.filas.length?"\n"+
    result.filas.map(row=>row.nombre+": capacidad "+(row.capacidad??"—")+
    ", ocupados antes "+(row.anteriores??"—")+", esta carga "+(row.actual??"—")+
    ", libres después "+(row.restantes??"—")).join("\n"):"");
  if(truckKey())truckCapacitySession.set(truckKey(),{
    modo:$("truckCapacityMode").value,segundoTipo:$("truckSecondKind").value,previas:$("truckPreviousChoice").value,
    inputs:Object.fromEntries(truckInputs.map(id=>[id,$(id).value]))
  });
  return result;
}
function openTruckPanel(load){
  truckCapacityTouched=false;
  const supplied=capacidadDeCarga(load);
  const cached=truckCapacitySession.get(user.id+"|"+load.almacen+"|"+load.codigo);
  $("truckCapacityPanel").hidden=false;
  $("truckCapacityMode").value=cached?.modo||(supplied.modo==="desglose"?"desglose":"total");
  $("truckSecondKind").value=cached?.segundoTipo||supplied.segundoTipo||"E";
  $("truckPreviousChoice").value=cached?.previas||"";
  for(const id of truckInputs)$(id).value=cached?.inputs?.[id]??"";
  if(!cached){
    $("truckCapacityG").value=supplied.grandes??"";
    $("truckCapacityP").value=$("truckSecondKind").value==="E"?(supplied.europeos??""):(supplied.pequenos??"");
    $("truckCapacityTotal").value=supplied.total??"";
  }
  $("truckCapacitySource").textContent=supplied.modo==="sin_datos"?
    "No constan huecos: se intentará leer el PDF original de esta carga. Si no aparecen, introduce la capacidad real del camión.":
    "Capacidad leída del PDF de esta carga: confirma G/E o G/P antes de calcular. No son los palés que requiere esta carga.";
  $("truckCapacityStart").hidden=currentReadOnly||currentPreparation.active||
    currentPreparation.finalized||load.estado!=="publicada";
  renderTruckAssessment();
}
async function recoverTruckCapacityFromPdf(load){
  if(!cargaHuecosPendientes(load)||legacyHeaderCache.has(load.documento_ruta))return;
  const route=load.documento_ruta,warehouse=load.almacen,code=load.codigo,userId=user?.id;
  try{
    const {data,error}=await client.storage.from(PDF_BUCKET).download(route);
    if(error)throw error;
    if(!validRequest(warehouse,userId)||current?.codigo!==code)return;
    const original=new File([data],code+".pdf",{type:"application/pdf"});
    const parsed=await parsePdfFile(original,{warehouse});
    if(!validRequest(warehouse,userId)||current?.codigo!==code)return;
    const extras=cabeceraLeida(load,parsed,warehouse);
    if(!extras)throw Error("El PDF no coincide con carga/almacén");
    legacyHeaderCache.set(route,extras);
    const formatos=["huecos_palets_grandes","huecos_palets_europeos","huecos_palets_pequenos"];
    if(formatos.some(field=>Number(extras[field])>0)){
      // Solo vista local. Nunca se reescribe una revisión de Supabase.
      for(const field of formatos)load[field]=extras[field];
      load.huecos_palets_total=null;load.huecos_origen="PDF releído";
    }else if(Number(extras.huecos_palets_total)>0){
      load.huecos_palets_total=extras.huecos_palets_total;
      load.huecos_origen="PDF releído";
    }
    if(!load.observaciones&&extras.observaciones)load.observaciones=extras.observaciones;
    renderLoadList();
    if(!truckCapacityTouched){
      const supplied=capacidadDeCarga(load);
      if(supplied.modo==="desglose")$("truckCapacityMode").value="desglose";
      $("truckSecondKind").value=supplied.segundoTipo||"E";
      $("truckCapacityG").value=supplied.grandes??"";
      $("truckCapacityP").value=$("truckSecondKind").value==="E"?(supplied.europeos??""):(supplied.pequenos??"");
      $("truckCapacityTotal").value=supplied.total??"";
      $("truckCapacitySource").textContent=supplied.modo==="sin_datos"?
        "El PDF no trae huecos reconocibles. Introduce manualmente la capacidad real del camión.":
        "Huecos recuperados del PDF original sin cambiar Supabase. Confirma sus valores antes de comenzar.";
      renderTruckAssessment();
    }else $("truckCapacitySource").textContent="El PDF se ha leído. Confirma los huecos que has introducido antes de calcular.";
  }catch(error){
    if(validRequest(warehouse,userId)&&current?.codigo===code){
      $("truckCapacitySource").textContent="No se pudieron recuperar los huecos desde el PDF. Introduce la capacidad real del vehículo.";
    }
  }
}
$("truckSecondKind").addEventListener("change",()=>{
  // Cambiar E por P no puede reutilizar cantidades del otro formato.
  for(const id of ["truckCapacityP","truckPreviousP","truckCurrentP"])$(id).value="";
  truckCapacityTouched=true;renderTruckAssessment();
});
for(const id of [...truckInputs,"truckCapacityMode","truckPreviousChoice"]){
  $(id).addEventListener("input",()=>{truckCapacityTouched=true;renderTruckAssessment();});
  $(id).addEventListener("change",()=>{truckCapacityTouched=true;renderTruckAssessment();});
}
$("truckCapacityCheck").addEventListener("click",()=>renderTruckAssessment());
$("truckCapacityStart").addEventListener("click",async()=>{
  if(currentReadOnly||!current||current.estado!=="publicada"||busy)return;
  const result=renderTruckAssessment();
  if(result.estado!=="viable"){
    $("truckCapacityResult").textContent+="\nNo se inicia el reloj hasta verificar huecos suficientes.";
    return;
  }
  await startCurrentPreparation();
  $("truckCapacityStart").hidden=Boolean(currentPreparation?.active||currentPreparation?.finalized);
});

async function openLoad(code,{source=loads,returnTo="loadsView",readOnly=loadsMode==="consulta"}={}){
  if(opening||busy||!user)return;
  const load=source.find(x=>x.codigo===code);if(!load)return;
  // Consultar y revisar nunca inicia ni interrumpe relojes de preparación.
  const assignedToOther=Boolean(load.preparador_id&&load.preparador_id!==user.id);
  currentReadOnly=readOnly||assignedToOther||["cerrada","verificacion_en_curso"].includes(load.estado);
  detailBackView=returnTo;
  current=load;selectedAisle="TODOS";$("productSearch").value="";
  currentPreparation={
    active:load.preparador_id===user.id&&Boolean(load.preparacion_inicio)&&!load.preparacion_fin,
    finalized:Boolean(load.preparacion_fin)
  };
  $("detailModeLabel").textContent=currentReadOnly?"CONSULTA DE CARGA":"PREPARACIÓN POR PASILLOS";
  $("detailTitle").textContent=load.codigo;
  $("detailSubtitle").textContent=[apodosEquipo(load.repartidor),load.ruta,load.almacen].filter(Boolean).join(" · ")||"Preparación por pasillos";
  const notice=$("prepStatus");
  notice.className="info-bar"+(currentPreparation.finalized?" complete":"");
  notice.textContent=assignedToOther?"Carga asignada a otro preparador. Puedes consultar sin modificar el reloj."
    :currentReadOnly?"Solo lectura: consultar no inicia, finaliza ni cambia preparaciones."
    :currentPreparation.active?"Preparación ya iniciada. Tiempo registrado en Supabase."
    :currentPreparation.finalized?"Preparación finalizada; la consulta no cambia los horarios."
    :"Se registrará automáticamente el inicio al abrir esta carga.";
  visible($("startPreparation"),false);
  visible($("finishPreparation"),!currentReadOnly&&currentPreparation.active);
  $("startPreparation").textContent="Reintentar inicio de preparación";
  const facts=$("detailFacts");facts.replaceChildren();
  const entries=[["Matrícula",load.matricula||"—"],["Peso",fmt(load.peso_kg)+" kg"],["Referencias",fmt(load.referencias)],["Estado",load.estado||"—"]];
  for(const [label,value] of entries){
    const d=document.createElement("div");d.className="fact";
    const small=document.createElement("small");small.textContent=label;
    const strong=document.createElement("b");strong.textContent=value;d.append(small,strong);facts.appendChild(d);
  }
  renderAisles();
  if(!switchView("detailView"))return;
  startPreparationClock();
  openTruckPanel(load);
  if(cargaHuecosPendientes(load))recoverTruckCapacityFromPdf(load).catch(()=>{});
  // La carga publicada requiere evaluación de huecos antes de iniciar el reloj.
  if(!currentReadOnly&&!currentPreparation.active&&!currentPreparation.finalized&&load.estado==="publicada"){
    $("prepStatus").textContent="Confirma los huecos y las cargas anteriores para iniciar la preparación.";
  }
}
$("startPreparation").addEventListener("click",()=>startCurrentPreparation());
$("finishPreparation").addEventListener("click",async()=>{
  if(busy||!current||currentReadOnly||!currentPreparation?.active)return;
  busy=true;$("finishPreparation").disabled=true;global("Finalizando la preparación de "+current.codigo+"…");
  try{
    const {error}=await client.rpc("kontrola_finalizar_preparacion",{p_codigo:current.codigo});
    if(error)throw error;
    currentPreparation={active:false,finalized:true};current.preparacion_fin=new Date().toISOString();current.estado="preparada";visible($("finishPreparation"),false);
    stopPreparationClock();renderPreparationClock();refreshOperatorDashboard().catch(()=>{});
    $("prepStatus").className="info-bar complete";
    $("prepStatus").textContent="Preparación finalizada. La carga ya puede ser verificada por otra persona.";
    global("Preparación finalizada con hora del servidor.","success");
  }catch(error){global("No se pudo finalizar la preparación: "+errorText(error),"error");}
  finally{busy=false;$("finishPreparation").disabled=false;}
});
function renderAisleMatrix(products){
  const matriz=crearMatrizPasillos(products);
  const summary=$("aisleMatrixSummary");summary.replaceChildren();
  const totals=[["Referencias",matriz.referencias],["Tipos de unidad",matriz.unidades.length],
    ["Pasillos y zonas",matriz.zonas],["Sin ubicación",matriz.sinUbicacion.length]];
  for(const [label,value] of totals){
    const card=document.createElement("div");card.className="aisle-metric";
    const strong=document.createElement("b");strong.textContent=fmt(value);
    const small=document.createElement("small");small.textContent=label;
    card.append(strong,small);summary.appendChild(card);
  }
  const slot=$("aisleMatrixTable");slot.replaceChildren();
  if(!matriz.pasillos.length){
    const notice=document.createElement("p");notice.className="muted";
    notice.textContent="No hay mercancía para mostrar con este filtro.";
    slot.appendChild(notice);return;
  }
  const table=document.createElement("table");table.className="aisle-matrix";
  const thead=document.createElement("thead"),tr=document.createElement("tr");
  for(const header of ["PASILLO",...matriz.unidades.map(etiquetaUnidad)]){
    const th=document.createElement("th");th.textContent=header;th.scope="col";tr.appendChild(th);
  }
  thead.appendChild(tr);table.appendChild(thead);
  const tbody=document.createElement("tbody");
  for(const aisle of matriz.pasillos){
    const row=document.createElement("tr");
    if(aisle.nombre==="SIN UBICACIÓN")row.className="unlocated";
    const first=document.createElement("th");first.scope="row";
    const button=document.createElement("button");button.type="button";button.className="aisle-jump";
    button.textContent=aisle.nombre;
    button.setAttribute("aria-label","Ver detalle del pasillo "+aisle.nombre);
    button.addEventListener("click",()=>{
      selectedAisle=aisle.nombre;renderAisles();
      $("productList").scrollIntoView({block:"start",behavior:"smooth"});
    });
    first.appendChild(button);row.appendChild(first);
    for(const u of matriz.unidades){
      const cell=document.createElement("td");cell.textContent=aisle.valores[u]?fmt(aisle.valores[u]):"";
      row.appendChild(cell);
    }
    // No sumar cajas, botellas y otros formatos en una única columna TOTAL.
    tbody.appendChild(row);
  }
  const totalsRow=document.createElement("tr");totalsRow.className="total-row";
  const label=document.createElement("th");label.scope="row";label.textContent="TOTAL";totalsRow.appendChild(label);
  for(const unit of matriz.unidades){
    const td=document.createElement("td");td.textContent=fmt(matriz.totales[unit]||0);totalsRow.appendChild(td);
  }
  tbody.appendChild(totalsRow);table.appendChild(tbody);slot.appendChild(table);
  if(matriz.sinUbicacion.length){
    const note=document.createElement("p");note.className="hint";
    note.textContent=matriz.sinUbicacion.length+" referencia(s) SIN UBICACIÓN conservadas. Pulsa esa fila para ver todos los detalles.";
    slot.appendChild(note);
  }
}
function renderAisles(){
  const products=filterProducts(current?.productos||[],$("productSearch").value);
  renderAisleMatrix(products);
  groups=agruparPasillos(products);
  const tabs=$("aisleTabs");tabs.replaceChildren();
  for(const name of ["TODOS",...groups.map(x=>x.nombre)]){
    const b=document.createElement("button");b.type="button";b.className="pill"+(name===selectedAisle?" active":"");
    const n=name==="TODOS"?groups.reduce((a,g)=>a+g.lineas.length,0):(groups.find(g=>g.nombre===name)?.lineas.length||0);
    b.textContent=(name==="TODOS"?"Todos":name)+" · "+n;
    b.setAttribute("aria-pressed",String(name===selectedAisle));
    b.addEventListener("click",()=>{selectedAisle=name;renderAisles();});
    tabs.appendChild(b);
  }
  const list=$("productList");list.replaceChildren();
  const relevant=groups.filter(x=>selectedAisle==="TODOS"||selectedAisle===x.nombre);
  if(!relevant.length){const p=document.createElement("p");p.className="muted";p.textContent="Sin líneas de mercancía para este filtro.";list.appendChild(p);}
  for(const group of relevant){
    const title=document.createElement("h2");title.textContent="Pasillo "+group.nombre;
    list.appendChild(title);
    for(const p of group.lineas){
      const row=document.createElement("div");row.className="product";
      const left=document.createElement("div");
      const sku=document.createElement("b");sku.textContent=p.sku;
      const desc=document.createElement("span");desc.className="description";desc.textContent=p.description||"Sin descripción";
      const loc=document.createElement("small");loc.textContent="Ubicación: "+(p.location||"SIN UBICACIÓN");
      left.append(sku,desc,loc);
      const qty=document.createElement("div");qty.className="qty";qty.append(document.createTextNode(fmt(p.qty)));
      const unit=document.createElement("small");unit.textContent=p.unit||"Sin unidad";qty.appendChild(unit);
      row.append(left,qty);list.appendChild(row);
    }
  }
}
$("productSearch").addEventListener("input",()=>{selectedAisle="TODOS";renderAisles();});
async function refreshReviewLoads(){
  const warehouse=selectedWarehouse,userId=user?.id;
  reviewLoads=[];$("reviewLoadsList").textContent="Consultando cargas preparadas por otros operarios…";
  const {data,error}=await client.rpc("kontrola_panel_cargas",{p_almacen:warehouse});
  if(!validRequest(warehouse,userId))return;
  if(error){$("reviewLoadsList").textContent="No se pueden cargar las verificaciones: "+errorText(error);throw error;}
  reviewLoads=ordenarCargas((data||[]).filter(load=>
    load.preparador_id&&load.preparador_id!==userId&&
    ["preparacion_en_curso","preparada","verificacion_en_curso","cerrada"].includes(load.estado)&&
    (!load.verificador_id||load.verificador_id===userId)
  ));
  renderReviewLoads();
}
function renderReviewLoads(){
  const target=$("reviewLoadsList");target.replaceChildren();
  const search=$("reviewSearch").value.trim().toLocaleLowerCase("es-ES");
  const hoy=jornadaFecha;
  const visibles=verificablesHoy(reviewLoads,{hoy,almacen:selectedWarehouse,userId:user?.id});
  const sinFecha=sinFechaVerificables(reviewLoads,{almacen:selectedWarehouse,userId:user?.id});
  const indicator=$("reviewDayStatus");
  indicator.textContent="Jornada "+hoy+" · "+visibles.length+" carga(s) de hoy"+
    (sinFecha.length?" · "+sinFecha.length+" sin fecha acreditada, fuera del recuento":"")+
    ". Poner a cero solo reinicia el filtro, no borra cargas.";
  const records=visibles.filter(r=>[r.codigo,r.ruta,r.matricula,r.repartidor].some(v=>String(v||"").toLocaleLowerCase("es-ES").includes(search)));
  if(!records.length){const p=document.createElement("p");p.className="muted";p.textContent=!visibles.length?"0 cargas verificables de hoy en "+warehouseLabel()+". Consulta el historial para días anteriores.":"Ninguna carga verificable coincide con el filtro de búsqueda.";target.appendChild(p);return;}
  for(const load of records){
    const button=document.createElement("button");button.type="button";button.className="load-card";
    const left=document.createElement("span"),title=document.createElement("strong"),meta=document.createElement("span");
    title.className="load-title";title.textContent=load.codigo;
    const incidents=Number(load.incidencias_pendientes||0);
    const progress=load.estado==="cerrada"?"Finalizada · "+incidents+" incidencia(s)":load.estado==="verificacion_en_curso"?"Continuar verificación":"Pendiente de iniciar";
    meta.className="load-meta";meta.textContent=[load.ruta,load.matricula,progress].filter(Boolean).join(" · ");
    left.append(title,meta);
    const weight=document.createElement("span");weight.className="load-weight";weight.textContent=fmt(load.peso_kg)+" kg";
    button.append(left,weight);button.addEventListener("click",()=>openVerification(load.codigo));target.appendChild(button);
  }
}
$("reviewSearch").addEventListener("input",renderReviewLoads);
$("reloadReviewLoads").addEventListener("click",()=>refreshReviewLoads().catch(()=>{}));
async function openVerification(code){
  if(opening||!user)return;
  const load=reviewLoads.find(item=>item.codigo===code);if(!load)return;
  current=load;currentVerification=null;verificationLines=buildVerificationLines(load.productos||[]);
  $("reviewDetailTitle").textContent=load.codigo;
  $("reviewDetailSubtitle").textContent=[apodosEquipo(load.repartidor),load.ruta,load.matricula,load.almacen].filter(Boolean).join(" · ")||"Carga preparada";
  switchView("reviewDetailView",{force:true});
  if(!load.verificador_id){renderVerification();return;}
  opening=true;global("Recuperando el trabajo guardado de "+code+"…");
  try{
    await startOrResumeVerification(load);
  }catch(err){global("No se pudo recuperar esta verificación: "+errorText(err),"error");}
  finally{opening=false;}
}
async function startOrResumeVerification(load){
    const {data,error}=await client.rpc("kontrola_iniciar_verificacion",{p_codigo:load.codigo,p_request_id:crypto.randomUUID()});
    if(error)throw error;
    const started=Array.isArray(data)?data[0]:data,id=started.id;
    const {data:lines,error:linesError}=await client.from("kontrola_verificacion_lineas")
      .select("linea,sku,descripcion,ubicacion,prevista_cantidad,unidad,comprobada_cantidad,comprobada_en")
      .eq("verificacion_id",id).order("linea",{ascending:true});
    if(linesError)throw linesError;
    load.estado=started.estado==="finalizada"?"cerrada":"verificacion_en_curso";load.verificador_id=user.id;
    currentVerification={id,load,finished:started.estado==="finalizada"};
    verificationLines=(lines||[]).map(line=>({
      lineNumber:Number(line.linea),sku:line.sku,description:line.descripcion,location:line.ubicacion,
      expectedQuantity:Number(line.prevista_cantidad),unit:line.unidad,
      checkedQuantity:line.comprobada_cantidad===null?null:Number(line.comprobada_cantidad),
      checkedAt:line.comprobada_en
    }));
    renderVerification();
}
$("startVerification").addEventListener("click",async()=>{
  if(busy||currentVerification||!current)return;
  busy=true;$("startVerification").disabled=true;global("Iniciando verificación…");
  try{await startOrResumeVerification(current);global("Verificación iniciada y guardada en el servidor.","success");}
  catch(error){global("No se pudo iniciar: "+errorText(error),"error");}
  finally{busy=false;$("startVerification").disabled=false;renderVerification();}
});
function renderVerification(){
  const summary=summarizeVerification(verificationLines);
  const reviewStatus=$("reviewStatus");
  reviewStatus.className="info-bar"+(currentVerification?.finished?" complete":summary.differences?" warning":"");
  reviewStatus.textContent=!currentVerification?"Modo consulta: inicia explícitamente la verificación para registrar cantidades.":currentVerification.finished
    ?"Verificación finalizada. La carga está cerrada en KONTROLA; las regularizaciones pendientes se realizan manualmente en Business Central."
    :summary.pending
      ?"Verificación en curso. Faltan "+summary.pending+" línea(s)."
      :"Todas las líneas están comprobadas. Puedes cerrar la carga aunque existan diferencias.";
  const progress=$("reviewProgress");progress.replaceChildren();
  for(const [label,value] of [["Líneas",summary.total],["Comprobadas",summary.checked],["Pendientes",summary.pending],["Diferencias",summary.differences]]){
    const fact=document.createElement("div");fact.className="fact";
    const small=document.createElement("small");small.textContent=label;
    const strong=document.createElement("b");strong.textContent=String(value);fact.append(small,strong);progress.appendChild(fact);
  }
  const target=$("verificationLines");target.replaceChildren();
  for(const line of verificationLines){
    const checked=line.checkedQuantity!==null;
    const difference=checked?line.checkedQuantity-line.expectedQuantity:null;
    const card=document.createElement("article");
    card.className="verification-line"+(checked?" is-checked":"")+(difference?" has-difference":"");
    const heading=document.createElement("div");heading.className="verification-line-head";
    const info=document.createElement("div"),sku=document.createElement("b"),description=document.createElement("span"),location=document.createElement("small");
    sku.textContent=line.sku;description.className="description";description.textContent=line.description||"Sin descripción";
    location.textContent="Ubicación: "+(line.location||"SIN UBICACIÓN");info.append(sku,description,location);
    const expected=document.createElement("span");expected.className="expected";expected.textContent=fmt(line.expectedQuantity)+" "+(line.unit||"");
    heading.append(info,expected);card.appendChild(heading);
    const form=document.createElement("form");form.className="verification-entry";
    const label=document.createElement("label");label.textContent="Cantidad física";
    const input=document.createElement("input");input.type="text";input.inputMode="decimal";input.required=true;
    input.autocomplete="off";input.value=checked?String(line.checkedQuantity).replace(".",","):"";
    input.setAttribute("aria-label","Cantidad física de "+line.sku);input.disabled=!currentVerification||currentVerification.finished;
    const save=document.createElement("button");save.type="submit";save.className="secondary";
    save.textContent=checked?"Actualizar":"Registrar";save.disabled=!currentVerification||currentVerification.finished;
    label.appendChild(input);form.append(label,save);
    form.addEventListener("submit",event=>{event.preventDefault();saveVerificationLine(line,input.value);});
    card.appendChild(form);
    if(checked){
      const note=document.createElement("p");note.className=difference?"difference-note":"match-note";
      note.textContent=difference
        ?"Diferencia: "+(difference>0?"+":"")+fmt(difference)+" "+(line.unit||"")
        :"Cantidad conforme";
      card.appendChild(note);
    }
    target.appendChild(card);
  }
  visible($("startVerification"),!currentVerification);
  $("finishVerification").disabled=!currentVerification||!summary.canFinish||currentVerification.finished||busy;
  const canReopen=["responsable","administrador"].includes(profile?.rol);
  visible($("reopenPanel"),canReopen&&currentVerification?.finished===true);
  $("reopenLoad").disabled=busy;
}
let pendingReopen=null;
$("reopenLoad").addEventListener("click",async()=>{
  if(busy||!current||currentVerification?.finished!==true)return;
  const motivo=$("reopenReason").value.trim();
  if(motivo.length<10)return global("El motivo de la reapertura debe tener al menos 10 caracteres.","error");
  // Mismo identificador mientras se reintenta la misma reapertura, para que el servidor no la duplique.
  if(!pendingReopen||pendingReopen.codigo!==current.codigo||pendingReopen.motivo!==motivo)pendingReopen={codigo:current.codigo,motivo,requestId:crypto.randomUUID()};
  busy=true;renderVerification();global("Reabriendo carga…");
  try{
    const {error}=await client.rpc("kontrola_reabrir_carga",{p_codigo:current.codigo,p_motivo:motivo,p_request_id:pendingReopen.requestId});
    if(error)throw error;
  }catch(error){
    global("No se pudo reabrir: "+errorText(error),"error");
    busy=false;renderVerification();return;
  }
  pendingReopen=null;$("reopenReason").value="";
  current.estado="verificacion_en_curso";
  try{
    await startOrResumeVerification(current);
    global("Carga reabierta. Queda registrada con su motivo.","success");
  }catch(error){
    global("Carga reabierta, pero no se ha podido recuperar la verificación: "+errorText(error),"warn");
  }finally{busy=false;renderVerification();}
});
async function saveVerificationLine(line,rawQuantity){
  if(busy||currentVerification?.finished)return;
  let quantity;
  try{quantity=parseCheckedQuantity(rawQuantity);}catch(error){return global(errorText(error),"error");}
  busy=true;renderVerification();global("Registrando "+line.sku+"…");
  try{
    const {error}=await client.rpc("kontrola_registrar_linea",{
      p_verificacion:currentVerification.id,p_linea:line.lineNumber,p_cantidad:quantity
    });
    if(error)throw error;
    line.checkedQuantity=quantity;line.checkedAt=new Date().toISOString();
    global("Cantidad registrada con hora del servidor.","success");
  }catch(error){global("No se pudo registrar la línea: "+errorText(error),"error");}
  finally{busy=false;renderVerification();}
}
$("finishVerification").addEventListener("click",async()=>{
  if(busy||currentVerification?.finished)return;
  const summary=summarizeVerification(verificationLines);if(!summary.canFinish)return;
  busy=true;renderVerification();global("Cerrando la verificación…");
  try{
    const {data,error}=await client.rpc("kontrola_finalizar_verificacion",{p_verificacion:currentVerification.id});
    if(error)throw error;
    const result=Array.isArray(data)?data[0]:data;
    currentVerification.finished=true;
    currentVerification.load.estado="cerrada";
    currentVerification.load.incidencias_pendientes=Number(result?.incidencias_pendientes||0);
    global("Carga cerrada. Incidencias pendientes: "+Number(result?.incidencias_pendientes||0)+".","success");
  }catch(error){global("No se pudo finalizar: "+errorText(error),"error");}
  finally{busy=false;renderVerification();}
});
async function openCurrentPdf(){
  if(!current?.documento_ruta)return global("No existe un PDF publicado para esta carga.","error");
  // Abrir la pestaña como consecuencia directa del clic, antes de solicitar la URL firmada.
  const popup=window.open("about:blank","_blank");
  if(popup)popup.opener=null;
  try{
    const {data,error}=await client.storage.from(PDF_BUCKET).createSignedUrl(current.documento_ruta,120);
    if(error)throw error;
    if(!data?.signedUrl)throw Error("No se ha obtenido la URL del documento.");
    if(popup&&!popup.closed)popup.location.replace(data.signedUrl);
    else window.location.assign(data.signedUrl);
  }catch(err){if(popup&&!popup.closed)popup.close();global("PDF no disponible: "+errorText(err),"error");}
}
function showCurrentReport(){
  if(!current)return;
  $("reportPaper").innerHTML=buildPreparationReport(current);
  $("reportTitle").textContent="Hoja procesada · "+current.codigo;
  $("reportView").hidden=false;document.body.classList.add("report-open");window.scrollTo(0,0);
}
$("viewPdf").addEventListener("click",openCurrentPdf);
$("reviewPdf").addEventListener("click",openCurrentPdf);
$("viewPreparationSheet").addEventListener("click",showCurrentReport);
$("downloadCompactA4").addEventListener("click",async()=>{
  if(!current)return;
  try{
    const bytes=generarPdfHojas([crearListadoPasillosA4(current)]);
    const name="VISURA_"+current.codigo+"_COR1_LISTADO_PASILLOS_A4.pdf";
    const file=new File([bytes],name,{type:"application/pdf"});
    const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent||"");
    if(ios&&navigator.share&&(typeof navigator.canShare!=="function"||navigator.canShare({files:[file]}))){
      await navigator.share({files:[file],title:"Listado por pasillos COR1 · "+current.codigo});
      global("Listado A4 creado. Comprueba el documento antes de imprimir.","success");
    }else{
      const url=URL.createObjectURL(file),link=document.createElement("a");
      link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      global("Listado A4 descargado: una sola página, casillas HECHO y referencias SIN UBICACIÓN.","success");
    }
  }catch(error){
    if(error?.name!=="AbortError")global("No se pudo generar el listado A4: "+errorText(error),"error");
  }
});
$("reviewSheet").addEventListener("click",showCurrentReport);
$("homeWarehouse").addEventListener("change",event=>selectWarehouse(event.target.value,"home"));
$("refreshHomeSummary").addEventListener("click",()=>refreshOperatorDashboard().catch(error=>{
  status("operatorSummaryStatus","No se puede actualizar: "+errorText(error),"error");
}));
$("checkUpdates").addEventListener("click",async()=>{
  try{
    status("settingsStatus","Buscando actualización…");
    const res=await fetch("./version.json?t="+Date.now(),{cache:"no-store"});
    if(!res.ok)throw Error("No se pudo consultar la versión.");
    const data=await res.json();
    if(data.version!==APP_VERSION){
      status("settingsStatus","Versión "+data.version+" publicada. Actualiza la aplicación para instalarla.");
      const reg=await navigator.serviceWorker?.getRegistration();if(reg)await reg.update();
    }else status("settingsStatus","La versión "+APP_VERSION+" es la última publicada.","success");
  }catch(e){status("settingsStatus",errorText(e),"error");}
});
$("logout").addEventListener("click",async()=>{
  if(busy||opening||adminController?.isBusy?.())return status("settingsStatus","Espera a que finalice la operación en curso antes de cerrar sesión.","error");
  if(!client)return;
  try{
    const {error}=await client.auth.signOut();
    if(error)throw error;
    loggedOut();
  }catch(error){
    status("settingsStatus","No se pudo cerrar la sesión en el servidor: "+errorText(error),"error");
  }
});
function renderConnection(){
  const target=$("connectionStatus");target.textContent=navigator.onLine?"En línea":esRepartidor()?"Sin conexión":"Sin conexión · no se guardará";
  target.className="connection-status"+(navigator.onLine?"":" offline");
}
window.addEventListener("online",()=>{
  renderConnection();if(esRepartidor())return;
  global("Conexión recuperada. Actualiza la pantalla para recuperar el trabajo guardado.","success");
  if(user)refreshOperatorDashboard().catch(()=>{});
});
document.addEventListener("visibilitychange",()=>{
  if(!document.hidden&&user){
    if(document.querySelector("#homeView:not([hidden])"))refreshOperatorDashboard().catch(()=>{});
    if(currentPreparation?.active)renderPreparationClock();
  }
});
window.addEventListener("offline",()=>{renderConnection();if(!esRepartidor())global("Sin conexión. KONTROLA no confirmará operaciones hasta recuperar la red.","error");});
renderConnection();
if(!RECEPCION_LAB&&"serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).catch(()=>{});
initialize();

// CONTROL HORARIO (línea 400) · montaje en PREPARA → OPERACIONES, solo administración.
// Modo demostración: puertos con datos ficticios; no lee ni escribe datos reales.
let controlHorarioUnmount=null;
function desmontarControlHorario(){if(controlHorarioUnmount){controlHorarioUnmount();controlHorarioUnmount=null}}
function puertosDemoControlHorario(data){
  const respuesta=(name,req)=>name==="fetch_vacation_document"?data["fetch:"+req.document_id]:name==="vacation_document_preview"?data["preview:"+req.kind]:data[name];
  return {
    query:async(name,req)=>structuredClone(respuesta(name,req)),
    command:async()=>({schema:"DEMO-LOCAL",outcome:"DEMO_NO_PERSISTIDO",version:0,replayed:false})
  };
}
$("preparacionControlHorario").addEventListener("click",async()=>{
  if(profile?.rol!=="administrador")return;
  if(!switchView("controlHorarioView"))return;
  desmontarControlHorario();
  const {acreditado:data}=await fetch("./src/control-horario/fixtures-demo.json").then(r=>r.json());
  const sesion=crypto.randomUUID();
  const sujeto=user?.id||"demo";
  const context={scope:"DEMO-PREPARA",subject:sujeto,session:sesion,period:data.home.period,worker_id:data.home.worker_id,resource:data.fichajes.resource};
  controlHorarioUnmount=mountControlHorario({
    container:$("controlHorarioHost"),context,view:"inicio",
    authorize:async({context:c})=>profile?.rol==="administrador"&&c.session===sesion&&c.subject===sujeto,
    ports:puertosDemoControlHorario(data),
    onNavigate:()=>{},onDocument:()=>{}
  });
});
$("backFromControlHorario").addEventListener("click",()=>{desmontarControlHorario();switchView("preparacionMenuView")});
// 0.3.115: cruz para borrar lo escrito en todos los buscadores.
try{activarBorrarBusquedas(document);}catch{}
