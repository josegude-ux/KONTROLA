import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const html=read("index.html");
const app=read("src/app.mjs");
const css=read("styles.css");

test("Control de Cargas aparece como submenú navegable sin duplicar operaciones",()=>{
  assert.match(html,/id="openCargas"[^>]*>/);
  assert.match(html,/id="cargasMenuView"[^>]*hidden/);
  for(const id of ["cargasConsultar","cargasPreparar","cargasVerificar","cargasHistorial","cargasAdministrar"]){
    assert.match(html,new RegExp('id="'+id+'"'));
    assert.ok(app.includes('$("'+id+'").addEventListener'),"Falta el manejador "+id);
  }
  assert.match(app,/openLoadsMenu\("cargasMenuView","consulta"\)/);
  assert.match(app,/openReviewMenu\("cargasMenuView"\)/);
  assert.match(css,/\.submenu-grid\{/);
});

test("importación accesible desde cargas solo para administración y sin borrar pendientes",()=>{
  const admin=read("src/admin.mjs");
  for(const id of ["cargasImportar","importLoadsShortcut"]){
    assert.match(html,new RegExp('id="'+id+'"[^>]*hidden'));
    assert.ok(app.includes('visible($("'+id+'"),ownProfile.rol==="administrador");'));
  }
  assert.ok(app.includes('$("cargasImportar").addEventListener("click",()=>openAdminMenu("cargasMenuView"));'));
  assert.ok(app.includes('$("importLoadsShortcut").addEventListener("click",()=>openAdminMenu("loadsView"));'));
  assert.ok(app.includes('if(profile?.rol!=="administrador"||!switchView("adminView"))return;'));
  assert.ok(admin.includes('await Promise.all([refreshReviewSelector(),refreshPendingPublish()]);'));
  assert.doesNotMatch(admin,/\$\("reviewLoadSelect"\)\.replaceChildren\(\);\$\("reviewLoadMessage"\)\.textContent="";/);
});

test("PDF mixto: administración reprocesa solo el almacén elegido sin copiar líneas previas",()=>{
  const source=read("src/admin.mjs");
  assert.match(source,/async function reprocessReviewWarehouse\(target\)/);
  assert.match(source,/parsePdfFile\(original,\{warehouse:target\}\)/);
  assert.match(source,/next\.id!==previous\.id\|\|next\.warehouse!==target\|\|next\.mixedWarehouse/);
  assert.doesNotMatch(source,/products:draft\.parsed\.products/);
  assert.doesNotMatch(source,/actualTotal:draft\.parsed\.actualTotal/);
  assert.match(source,/Reprocesar SOLO COR1/);
  assert.match(source,/El PDF original sigue intacto/);
  assert.match(source,/Guardar revisión para actualizar la carga pendiente/);
});

test("importación F/C prepara COR1, impresión original COR1 y hoja COR2 independiente",()=>{
 const admin=read("src/admin.mjs");
 const core=read("src/core.mjs");
 const vendor=read("scripts/build-vendor.mjs");
 for(const id of ["printCor1Pack","previewCor2Detail","warehousePrintActions"])
   assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(admin,/parsePdfFile\(file,\{warehouse:"COR_01_COR"\}\)/);
 assert.match(admin,/if\(draft\.parsed\.warehouse!=="COR_01_COR"\)return setStatus\("No se puede publicar COR2/);
 assert.match(admin,/numeroPaginasCor1:parsed\.pageNumbers/);
 assert.match(admin,/unirPaginasCor1YDetalle/);
 assert.match(admin,/buildPreparationReport\(asPayload\(parsed\),\{informativoCor2:true\}\)/);
 assert.match(admin,/draft\.state!=="publicada"\|\|!isCor1/);
 assert.match(read("sw.js"),/\.\/vendor\/pdf-lib\.min\.mjs/);
 assert.match(read("sw.js"),/\.\/src\/mixed-print\.mjs/);
 assert.match(vendor,/outfile:"vendor\/pdf-lib\.min\.mjs"/);
 assert.match(core,/fileIdentity\?"COR_01_COR"/);
});

test("la matriz y el A4 v1.3 son acciones COR1 sin sustituir la hoja detallada",()=>{
  const admin=read("src/admin.mjs");
  const css=read("styles.css");
  for(const id of ["aisleMatrixSummary","aisleMatrixTable","downloadCompactA4","saveCompactA4Admin"])
    assert.match(html,new RegExp('id="'+id+'"'));
  assert.match(app,/renderAisleMatrix\(products\)/);
  assert.match(app,/crearMatrizPasillos\(products\)/);
  assert.match(app,/crearListadoPasillosA4\(current\)/);
  assert.match(admin,/crearListadoPasillosA4\(asPayload\(draft\.parsed\)\)/);
  assert.match(admin,/saveCompactA4Admin"\)\.disabled=busy\|\|!draft\|\|draft\.state!=="publicada"\|\|!isCor1/);
  assert.match(css,/\.aisle-matrix-scroll/);
  assert.match(read("sw.js"),/\.\/src\/aisle-matrix\.mjs/);
  assert.match(html,/id="viewPreparationSheet"/);
  assert.match(html,/id="previewCor2Detail"/);
});

test("Tanques permanece totalmente oculto y sin acciones activas",()=>{
  assert.doesNotMatch(html,/tanques/i);
  assert.doesNotMatch(app,/openTanques|cargasTanques/i);
});

test("La administración se muestra únicamente a perfiles autorizados",()=>{
  assert.match(html,/id="cargasAdministrar"[^>]*hidden/);
  assert.match(app,/visible\(\$\("cargasAdministrar"\),ownProfile\.rol==="administrador"\)/);
  assert.match(app,/if\(profile\?\.rol!=="administrador"/);
});

test("La navegación conserva los accesos previos y los regresos al submenú",()=>{
  for(const id of ["openPreparation","openReview","openAdmin","openSettings","backFromLoads","backFromReviewLoads"]){
    assert.match(html,new RegExp('id="'+id+'"'));
  }
  assert.match(app,/switchView\(loadsParent\)/);
  assert.match(app,/switchView\(reviewLoadsParent\)/);
  assert.match(app,/currentReadOnly\|\|currentPreparation\?\.active/);
  assert.match(html,/id="cargasHistoryView"[^>]*hidden/);
});

test("La versión y el caché están preparados para instalar nuevas pantallas",()=>{
  const version=JSON.parse(read("version.json")).version;
  assert.equal(version,"0.3.142");
  assert.equal(JSON.parse(read("package.json")).version,version);
  assert.equal(JSON.parse(read("package-lock.json")).version,version);
  assert.ok(read("src/config.mjs").includes(`APP_VERSION="${version}"`));
  assert.ok(html.includes(`id="appVersion">${version}<`));
  assert.match(read("sw.js"),/kontrola-integral-visura-v083-control-dos-flujos-r1l3-lab-0345/);
});

test("Las consultas descartan respuestas de sesiones o almacenes anteriores",()=>{
  assert.match(app,/const validRequest=\(warehouse,userId\)=>selectedWarehouse===warehouse&&user\?\.id===userId/);
  for(const marker of ["async function refreshLoads()","async function refreshReviewLoads()","async function refreshOperatorDashboard()"]){
    const start=app.indexOf(marker);
    assert.ok(start>=0,"Falta función "+marker);
    assert.match(app.slice(start,start+1200),/if\(!validRequest\(warehouse,userId\)\)return;/);
  }
});

test("El historial exporta CSV e imprime solo registros filtrados",()=>{
  for(const id of ["historyDownload","historyPrint"]){
    assert.match(html,new RegExp('id="'+id+'"[^>]*disabled'));
    assert.ok(app.includes('$("'+id+'").addEventListener'),"Sin controlador "+id);
  }
  assert.match(app,/csvHistorial\(records,selectedWarehouse\)/);
  assert.match(app,/htmlResumenHistorial\(records,/);
  assert.match(read("sw.js"),/\.\/src\/history\.mjs/);
});

test("Mi actividad muestra solo contadores, sin listado de eventos con fecha y hora",()=>{
 assert.match(html,/id="operatorSummary"/);
 assert.doesNotMatch(html,/id="operatorActivity"/);
 const start=app.indexOf("async function refreshOperatorDashboard()");
 const end=app.indexOf("async function initialize()",start);
 assert.ok(start>=0&&end>start);
 const dashboard=app.slice(start,end);
 assert.match(dashboard,/kontrola_resumen_zona/);
 assert.doesNotMatch(dashboard,/kontrola_actividad|creado_en|toLocaleString/);
});

test("inicio visual inspirado en INVENTA conserva rutas, permisos y estados",()=>{
  assert.match(html,/class="home-grid inventa-inspired-home visura-a-grid"/);
  assert.match(html,/id="homeView" class="view visura-maquetacion-a"/);
  for(const id of ["openPreparation","openReview","openCargas","openAdmin"]){
    assert.match(html,new RegExp('id="'+id+'"[^>]*class="feature'));
    assert.match(app,new RegExp('\\$\\("'+id+'"\\)\\.addEventListener'));
  }
  assert.match(html,/id="openAdmin"[^>]*hidden/);
  assert.match(html,/id="operatorSummary"/);
  assert.match(html,/id="homeWarehouse"/);
  assert.match(css,/inventa-inspired-home/);
});

test("Maquetación A usa cuatro fotos aprobadas, distintas y precargadas sin conexión",()=>{
 const images={
  openPreparation:"foto-preparacion-sin-texto.webp",
  openReview:"foto-control-cargas-sin-texto.webp",
  openCargas:"foto-operaciones-sin-texto.webp",
  openAdmin:"foto-administracion-sin-texto.webp"
 };
 const cache=read("sw.js");
 const paths=[];
 for(const [id,file] of Object.entries(images)){
   const card=html.match(new RegExp(`<button id="${id}"[\\s\\S]*?</button>`))?.[0];
   assert.ok(card,`Falta tarjeta ${id}`);
   const src=`./assets/maquetacion-a/${file}`;
   assert.ok(card.includes(`background-image:url('${src}')`),`Foto incorrecta para ${id}`);
   assert.match(card,/class="va-photo" aria-hidden="true"/);
   assert.ok(cache.includes(JSON.stringify(src)),`Foto fuera de caché ${src}`);
   const bytes=readFileSync(new URL("../"+src.slice(2),import.meta.url));
   assert.ok(bytes.length>1000&&bytes.length<=2000000,`Tamaño inválido ${src}`);
   assert.equal(bytes.subarray(0,4).toString("ascii"),"RIFF");
   assert.equal(bytes.subarray(8,12).toString("ascii"),"WEBP");
   paths.push(src);
 }
 assert.equal(new Set(paths).size,4,"No repetir fotografías entre tarjetas");
 assert.match(html,/id="openAdmin"[^>]*hidden/);
 assert.equal(html.includes("raw.githubusercontent.com/josegude-ux/INVENTA-"),false);
 assert.doesNotMatch(cache,/ORIGINAL_INVENTA_IMAGES/);
 assert.ok(cache.includes('"./assets/maquetacion-a/visura-maquetacion-a-v1.css"'));
});

test("preparación recupera inicio automático con reloj del servidor y consulta sin mutaciones",()=>{
  assert.match(html,/id="prepClock"[^>]*role="timer"/);
  assert.match(app,/async function startCurrentPreparation\(\)/);
  assert.match(app,/p_request_id:crypto\.randomUUID\(\)/);
  assert.match(app,/if\(!currentReadOnly&&!currentPreparation\.active&&!currentPreparation\.finalized&&load\.estado==="publicada"\)/);
  assert.match(app,/await startCurrentPreparation\(\)/);
  assert.match(app,/\$\("truckCapacityStart"\)\.addEventListener/);
  assert.match(app,/currentReadOnly=readOnly\|\|assignedToOther/);
  assert.match(app,/formatPreparationDuration\(current\.preparacion_inicio/);
  assert.match(app,/setInterval\(\(\)=>/);
  assert.match(app,/if\(id!=="detailView"\)stopPreparationClock\(\)/);
  assert.match(app,/function openLoadsMenu\(parent="homeView",mode="preparacion"\)/);
  assert.match(app,/openLoadsMenu\("cargasMenuView","consulta"\)/);
});
test("Volver fijo arriba a la izquierda es común a todas las vistas operativas",()=>{
  assert.match(html,/id="globalBack"[^>]*hidden/);
  assert.match(css,/#shell \.topbar \.topbar-back/);
  assert.match(css,/#shell \.view \.page-heading>\.back-button\{display:none\}/);
  assert.match(css,/\.report-view \.report-controls\{position:sticky/);
  for(const id of ["cargasHistoryView","loadsView","detailView","reviewLoadsView","reviewDetailView"]){
    assert.match(app,new RegExp(id+':"back'));
  }
  assert.match(app,/view==="adminView"\)switchView\(adminParent\)/);
  assert.match(app,/\$\("globalBack"\)\.hidden=id==="homeView"/);
});
test("las cargas nunca se indican como borradas cuando falla el resumen o se cambia de almacén",()=>{
  assert.match(html,/id="operatorSummaryStatus"/);
  assert.match(html,/id="homeWarehouse"/);
  assert.match(html,/id="refreshHomeSummary"/);
  assert.match(app,/No se han podido consultar las cargas de/);
  assert.match(app,/Los datos del servidor no se han borrado/);
  assert.match(app,/mostrar cero no significa que los datos se hayan eliminado/);
  assert.match(app,/warehouses\.find\(item=>item\.codigo===warehouse\)/);
});

test("almacenes visibles y filtros claros",()=>{
 for(const id of ["loadsWarehouseHint","reviewWarehouseHint"])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(app,/function updateWarehouseLabels/);
 assert.match(app,/No hay cargas publicadas en /);
 assert.match(app,/0 cargas verificables de hoy en /);
 assert.match(html,/Al abrir una carga publicada se comprobarán los huecos/);
 assert.match(app,/\$\("loadSearch"\)\.value=""/);
 assert.match(app,/\$\("reviewSearch"\)\.value=state\.busqueda/);
});

test("preparación muestra la matrícula destacada y el cálculo desglosado existente",()=>{
  assert.match(app,/desglosarBultos\(r\.productos\)/);
  assert.match(app,/Bultos desglosados:/);
  assert.match(app,/Sin desglose disponible/);
  assert.doesNotMatch(app,/bundles\.textContent="Bultos: "/);
  assert.match(app,/plateValue\.textContent=r\.matricula/);
  assert.match(css,/\.load-plate-label\{/);
  assert.match(css,/\.load-plate-value\{/);
});

test("la preparación sitúa bultos totales sobre el peso con la misma jerarquía visual",()=>{
  const start=app.indexOf("function renderLoadList()");
  const end=app.indexOf("// Historial de lectura",start);
  const preparation=app.slice(start,end);
  assert.match(preparation,/totalBultosDelDesglose\(breakdown\)/);
  assert.match(preparation,/total\.textContent=totalBultos===null\?"— bultos"/);
  assert.ok(preparation.indexOf("summary.append(total,weight)")>0);
  assert.match(css,/#loadsList \.load-card-summary\{/);
  assert.match(css,/#loadsList \.load-bundles-total\{font-weight:800;font-size:16px/);
  assert.match(css,/\.load-weight\{font-weight:800;font-size:16px/);
});

test("los huecos del camión aparecen junto a matrícula con G y P",()=>{
  const start=app.indexOf("function renderLoadList()");
  const end=app.indexOf("// Historial de lectura",start);
  const preparation=app.slice(start,end);
  assert.match(preparation,/vehicle\.append\(plate,pallets\)/);
  assert.match(preparation,/palletsValue\.textContent=formatearHuecosPalets\(r\.huecos_palets_grandes,r\.huecos_palets_pequenos,r\.huecos_palets_total,r\.huecos_palets_europeos\)/);
  assert.match(preparation,/HUECOS PALÉS/);
  assert.doesNotMatch(preparation,/palets_para_carga/);
  assert.match(css,/#loadsList \.load-vehicle\{/);
  assert.match(css,/#loadsList \.load-pallets\{/);
});

test("la lista usa la cabecera de la revisión vigente del mismo almacén",()=>{
  const refresh=app.slice(app.indexOf("async function refreshLoads()"),app.indexOf("function renderLoadList()"));
  assert.match(refresh,/\.from\("kontrola_carga_revisiones"\)/);
  assert.match(refresh,/\.eq\("vigente",true\)\.eq\("almacen",warehouse\)/);
  assert.match(refresh,/if\(!validRequest\(warehouse,userId\)\)return/);
  assert.match(refresh,/observaciones:carga_datos->>observaciones/);
  assert.match(refresh,/huecos_palets_grandes:carga_datos->>huecos_palets_grandes/);
  const list=app.slice(app.indexOf("function renderLoadList()"),app.indexOf("// Historial de lectura"));
  assert.match(list,/id\.textContent=r\.codigo\+\(observaciones\?" - "\+observaciones:""\)/);
  assert.match(list,/r\.observaciones/);
  assert.doesNotMatch(list,/innerHTML/);
});

test("la importación conserva las observaciones y los huecos del PDF sin migraciones",()=>{
  const admin=read("src/admin.mjs");
  assert.match(admin,/observaciones:parsed\.observations\?\.trim\(\)\|\|null/);
  assert.match(admin,/huecos_palets_grandes:parsed\.palletsLarge/);
  assert.match(admin,/huecos_palets_pequenos:parsed\.palletsSmall/);
  assert.match(admin,/observations:payload\.observaciones/);
  assert.match(read("src/core.mjs"),/leerObservacionesCabecera\(pages\)/);
});


test("la lectura de PDF antiguos es voluntaria y no modifica Supabase ni relojes",()=>{
 const pdf=read("src/legacy-header.mjs");
 assert.match(html,/id="readLegacyHeaders"/);
 assert.match(html,/id="legacyHeaderStatus"/);
 assert.match(app,/\$\("readLegacyHeaders"\)\.addEventListener\("click"/);
 assert.match(app,/client\.storage\.from\(PDF_BUCKET\)\.download\(load\.documento_ruta\)/);
 assert.match(app,/await parsePdfFile\(original,\{warehouse\}\)/);
 assert.match(app,/cargasCabeceraPendiente\(/);
 assert.match(app,/legacyHeaderCache\.clear\(\)/);
 assert.match(app,/serial!==loadsRequestSerial/);
 assert.match(app,/if\(!validRequest\(warehouse,userId\)\|\|serial!==loadsRequestSerial\)return/);
 assert.match(app,/statusElement\.textContent="Leyendo cabecera "/);
 for(const mutation of [".insert(", ".upsert(", ".update(", ".delete(", ".rpc("])assert.ok(!pdf.includes(mutation),"Prohibida escritura en helper: "+mutation);
 const start=app.indexOf("async function leerCabecerasAntiguas()");
 const end=app.indexOf("function renderLoadList()",start);
 const legacy=app.slice(start,end);
 for(const mutation of [".insert(", ".upsert(", ".update(", ".delete(", ".rpc(", "startCurrentPreparation(", "openLoad("])assert.ok(!legacy.includes(mutation),"Prohibida escritura en lectura PDF: "+mutation);
});

test("los PDF leídos se muestran solo durante la sesión y se mantienen al refrescar",()=>{
 assert.match(app,/legacyHeaderCache\.set\(load\.documento_ruta,extras\)/);
 assert.match(app,/const cached=legacyHeaderCache\.get\(load\.documento_ruta\)/);
 assert.match(app,/cached&&cargaHuecosPendientes\(enriched\)/);
 assert.match(app,/legacyHeaderCache\.clear\(\)/);
 assert.match(app,/id\.textContent=r\.codigo\+\(observaciones\?" - "\+observaciones:""\)/);
});

test("0.3.89: volver desde Hojas de carga con sesión guardada no enseña usuario y contraseña",()=>{
 const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 const css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
 const app=readFileSync(new URL("../src/app.mjs",import.meta.url),"utf8");
 assert.ok(html.indexOf('classList.add("auth-checking")')<html.indexOf('id="loginView"'),"se marca antes de pintar el acceso");
 assert.ok(html.includes("Abriendo VISURA…"));
 assert.ok(css.includes("body.auth-checking #loginForm"));
 assert.equal((app.match(/classList\.remove\("auth-checking"\)/g)||[]).length,3,"se quita al entrar, al pedir clave nueva y al cerrar sesión");
 assert.ok(app.includes("await usuarioGuardado(client)"),"un fallo puntual de red no cierra la sesión");
});

test("0.3.90: Preparación abre el panel para importar e imprimir; Operaciones, solo el control",()=>{
 const panel=read("control-cargas-prueba3.html"),app=read("src/app.mjs");
 assert.ok(panel.includes('body[data-modo="control"] .solo-prep,body[data-modo="preparacion"] .solo-control{display:none!important}'));
 for(const id of ['for="pdfs"','id="printSelected"','id="generateAll"','id="printPlates"','id="printDelivery"','id="detailReport"'])
  assert.match(panel,new RegExp('class="[^"]*solo-prep[^"]*"[^>]*'+id.replace(/"/g,'"')+'|'+id+'[^>]*class="[^"]*solo-prep'),id);
 for(const id of ['id="openCierre"'])
  assert.match(panel,new RegExp('class="[^"]*solo-control[^"]*"[^>]*'+id+'|'+id+'[^>]*class="[^"]*solo-control'),id);
 assert.ok(app.includes('standalone.searchParams.set("modo",fromPrep?"preparacion":"control")'),"iPhone");
 assert.ok(app.includes('"&modo="+modo'),"ordenador y tablet");
});

test("0.3.90: permisos del panel: operario sin importar, imprimir en bloque, copias ni eliminar",()=>{
 const panel=read("control-cargas-prueba3.html");
 assert.ok(panel.includes('body:not([data-rol="responsable"]):not([data-rol="administrador"]) .solo-resp{display:none!important}'));
 for(const id of ['for="pdfs"','for="excelErp"','id="printSelected"','id="generateAll"','id="printPlates"','id="printDelivery"','id="backup"','for="restoreInput"','id="clear"','id="controlSelected"','id="p3Reassign"','id="openStats"'])
  assert.match(panel,new RegExp('class="solo-resp [^"]*"[^>]*'+id),id);
 assert.ok(panel.includes("document.body.dataset.rol=perfil.rol"));
 assert.ok(!/class="solo-resp[^"]*"[^>]*id="(p3Controlled|detailReport)"/.test(panel),"el operario conserva Carga controlada y Generar listado");
});

test("0.3.91: en móvil los filtros del panel de cargas no se quedan fijos",()=>{
 assert.ok(read("control-cargas-prueba3.html").includes("@media(max-width:900px){.prep-tools{position:static;z-index:auto}}"));
});

test("0.3.92: el rol operario se muestra como controlador",()=>{
 assert.ok(read("src/app.mjs").includes('ownProfile.rol==="operario"?"controlador":ownProfile.rol'));
});

test("0.3.93: un solo «Volver» arriba también dentro del panel de cargas",()=>{
 const app=read("src/app.mjs"),panel=read("control-cargas-prueba3.html");
 assert.ok(app.includes('if(view==="cargasMenuView")volverDesdePanelCargas();'));
 assert.ok(app.includes('postMessage({type:"visura-atras"},location.origin)'));
 assert.ok(panel.includes("body.p3-embebido #back,body.p3-embebido #closeStats,body.p3-embebido #closeReport,body.p3-solo #back,body.p3-solo #closeStats,body.p3-solo #closeReport{display:none!important}"));
 assert.ok(panel.includes("type:'visura-atras-respuesta'"));
 assert.ok(panel.includes("body.p3-solo .screen{top:var(--p3-head-h,0px)}"),"iPhone: la cabecera no queda tapada");
 assert.ok(panel.includes("atras.addEventListener('click',e=>{if(p3CerrarPantalla())e.preventDefault();});"));
 assert.ok(app.includes('history.pushState({visuraAtras:true},"",location.href)'),"flecha atrás del navegador");
});

test("0.3.114: «Cambiar operario» visible para el supervisor en Preparación y en Operaciones",()=>{
 const panel=read("control-cargas-prueba3.html");
 assert.ok(panel.includes('<button class="solo-resp btn light" type="button" id="p3Reassign"'),"solo responsable/administrador, en los dos modos");
 assert.ok(panel.includes("$('p3ReassignHint').textContent="),"explica por qué está desactivado");
});

test("0.3.116: «Carga controlada» también en Preparación de cargas",()=>{
 const panel=read("control-cargas-prueba3.html");
 assert.ok(panel.includes('<button class="btn" type="button" id="p3Controlled"'),"botón de la carga, en los dos modos");
 assert.ok(panel.includes('<button class="solo-resp btn light" id="controlSelected"'),"en bloque, supervisor, en los dos modos");
});

test("0.3.117: «Frío del día» ordenado por número de carga",()=>{
 const panel=read("control-cargas-prueba3.html");
 assert.ok(panel.includes("matchesOperatingP3Route(r,ruta)).sort(ordenPorNumeroCarga)"),"fichas de repartidor por número de carga");
 assert.ok(panel.includes("l.date===date).sort(ordenPorNumeroCarga)"),"listado FRÍO por número de carga");
});

test("0.3.119: listado FRÍO con todo el día; fichas solo de las marcadas con «Sin imprimir»",()=>{
 const panel=read("control-cargas-prueba3.html");
 assert.ok(panel.includes("function frioSoloMarcadas(todas){return soloSinImprimir&&todas.some(r=>selectedIds.has(r.id));}"),"solo con el filtro encendido y algo marcado");
 assert.ok(panel.includes("function fichasFrioDe(todas){return frioSoloMarcadas(todas)?todas.filter(r=>selectedIds.has(r.id)):todas;}"),"fichas: marcadas o todas");
 assert.ok(panel.includes("if(!conFicha.has(l.id))continue;const ficha=fichaFrioIndividual(l)"),"el listado sigue con todas, las fichas se filtran");
});

test("0.3.119: tras imprimir el frío de las marcadas, se desmarcan",()=>{
 const panel=read("control-cargas-prueba3.html");
 assert.ok(panel.includes("fichasMarcadasImpresas=soloMarcadas?[...conFicha]:[];"));
 assert.ok(panel.includes("if(fichasMarcadasImpresas.length){for(const id of fichasMarcadasImpresas)selectedIds.delete(id);"));
});
