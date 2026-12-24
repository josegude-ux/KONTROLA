import {test,expect} from '@playwright/test';
import {createHash} from 'node:crypto';
import {PDFDocument,StandardFonts} from 'pdf-lib';
const scope='a'.repeat(24),key='control_cargas_prueba_integrada_2_visura_'+scope;
const url='/control-cargas-prueba3.html?visura_scope='+scope;
const local=[
 {id:'LP26-90001',date:'03/12/2026',truck:'CR009',route:'NORTE',plate:'1111AAA',operator:'LOCAL',weight:100,refs:1,verified:true,products:[{sku:'A',qty:1}],status:'Pendiente'},
 {id:'LP26-90002',date:'04/12/2026',destination:'FERROL',route:'SUR',plate:'2222BBB',operator:'OTRO',weight:200,refs:2,verified:true,products:[{sku:'B',qty:1}],status:'Finalizada'}
];
const remote=[
 {codigo:'LP26-90003',fecha_carga:'03/12/2026',destino:'CORUÑA',ruta:'NORTE',matricula:'3333CCC',operario_nombre:'ANA',estado:'sin_iniciar',peso_kg:300},
 {codigo:'LP26-90004',fecha_carga:'04/12/2026',destino:'FERROL',ruta:'SUR',matricula:'4444DDD',operario_nombre:'LUIS',estado:'finalizada',peso_kg:400},
 {codigo:'LP26-90005',ruta:'NORTE',matricula:'5555EEE',operario_nombre:'ANA',estado:'en_preparacion',peso_kg:500}
];
test('iPhone PRUEBA_3: fecha, ruta, operario, matrícula, estado y búsqueda filtran locales + compartidas',async({page})=>{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.route('**/src/prueba3-tiempos.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:
 "export async function iniciarTiemposPrueba3(){return {remoteRows(){return "+JSON.stringify(remote)+".map(x=>({...x,_p3remote:true,id:x.codigo,pdfHash:'ficticio',weight:x.peso_kg,refs:1,route:x.ruta,plate:x.matricula}))},status(r){return r.estado==='finalizada'||r.status==='Finalizada'?'Finalizada':r.estado==='en_preparacion'?'En preparación':'Sin iniciar'},badge(){return '<span>FICTICIO</span>'},remoteCard(r){return '<div class=\"list-btn p3-remote\">'+r.codigo+'</div>'}}}"
 }));
 await page.goto(url);
 await page.evaluate(({key,local})=>localStorage.setItem(key,JSON.stringify(local)),{key,local});
 await page.reload();
 const cards=()=>page.locator('#loadList .load-entry, #loadList .p3-remote');
 await expect(cards()).toHaveCount(5);
 await expect(page.locator('#dailyDate')).toHaveValue('');
 const initial=await page.evaluate(key=>localStorage.getItem(key),key);
 await page.locator('#dailyDate').fill('2026-12-03');
 await expect(cards()).toHaveCount(2);
 await expect(page.locator('#p3UndatedNotice')).toContainText('1 copias compartidas sin fecha');
 await page.locator('#dailyDate').fill('2026-12-05');
 await expect(cards()).toHaveCount(0);
 await page.locator('#dailyReset').click();await expect(cards()).toHaveCount(5);
 await page.locator('#dailyOperator').selectOption('ANA');await expect(cards()).toHaveCount(2);
 await page.locator('#dailyOperator').selectOption('');
 await expect(page.locator('#dailyRoute')).toHaveValue('');
 await expect(page.locator('#dailyRoute option')).toHaveCount(4);
 await page.locator('#dailyRoute').selectOption('FERROL');await expect(cards()).toHaveCount(2);
 await expect(page.locator('#p3FilteredCount')).toContainText('Ruta: Ferrol');
 await page.locator('#dailyRoute').selectOption('CORUÑA');await expect(cards()).toHaveCount(2);
 await page.locator('#dailyRoute').selectOption('SIN_ASIGNAR');await expect(cards()).toHaveCount(1);
 await expect(page.locator('#p3FilteredCount')).toContainText('Ruta: Sin asignar');
 await page.locator('#dailyRoute').selectOption('');
 await page.locator('#dailyPlate').selectOption('3333CCC');await expect(cards()).toHaveCount(1);
 await page.locator('#dailyPlate').selectOption('');
 await page.locator('[data-filter="Finalizada"]').click();await expect(cards()).toHaveCount(2);
 await page.locator('[data-filter="Todas"]').click();
 await page.locator('#loadSearch').fill('LP26-90005');await expect(cards()).toHaveCount(1);
 await page.locator('#loadSearch').fill('LP26-90001');await expect(cards()).toHaveCount(1);
 await page.locator('#selectVisible').click();
 await expect(page.locator('input[data-select-id]:checked')).toHaveCount(1);
 await page.locator('#loadSearch').fill('');
 await expect(page.locator('input[data-select-id="LP26-90002"]')).not.toBeChecked();
 await page.locator('#clearSelection').click();
 await page.locator('#loadSearch').fill('LP26-90001');
 await expect(cards()).toHaveCount(1);
 await page.locator('#dailyReset').click();
 await expect(page.locator('#loadSearch')).toHaveValue('');
 await expect(cards()).toHaveCount(5);
 await expect(page.locator('#p3BackToVisura')).toBeVisible();
 expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe(initial);
 expect(await page.evaluate(()=>document.querySelectorAll('iframe').length)).toBe(0);
});


test('hoja de reparto y matrículas por peso respetan los filtros activos además de la selección manual',async({page})=>{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 const rows=[
  {id:'LP26-91001',date:'03/12/2026',truck:'CR001',destination:'CORUÑA',plate:'1111AAA',operator:'ANA',driver:'ANA',warehouse:'COR_01_COR',hasCor:true,weight:1200,refs:1,verified:true,mixedWarehouse:false,cold:[],barrels:[],products:[{sku:'A',qty:1}],status:'Pendiente'},
  {id:'LP26-91002',date:'04/12/2026',truck:'CR002',destination:'CORUÑA',plate:'2222BBB',operator:'LUIS',driver:'LUIS',warehouse:'COR_01_COR',hasCor:true,weight:1400,refs:1,verified:true,mixedWarehouse:false,cold:[],barrels:[],products:[{sku:'B',qty:1}],status:'Pendiente'},
  {id:'LP26-91003',date:'03/12/2026',truck:'FR003',destination:'FERROL',plate:'3333CCC',operator:'ANA',driver:'ANA DOS',warehouse:'COR_01_COR',hasCor:true,weight:1300,refs:1,verified:true,mixedWarehouse:false,cold:[],barrels:[],products:[{sku:'C',qty:1}],status:'Pendiente'}
 ];
 await page.goto(url);
 await page.evaluate(({key,rows})=>localStorage.setItem(key,JSON.stringify(rows)),{key,rows});
 await page.reload();
 await page.locator('#selectAll').click();
 await page.locator('#dailyDate').fill('2026-12-03');
 await page.locator('#dailyOperator').selectOption('ANA');
 await page.locator('#dailyRoute').selectOption('CORUÑA');
 await page.locator('#dailyPlate').selectOption('1111AAA');
 await page.locator('#loadSearch').fill('LP26-91001');
 await page.locator('#printPlates').click();
 await expect(page.locator('#originalPages')).toContainText('1111AAA');
 await expect(page.locator('#originalPages')).not.toContainText('2222BBB');
 await expect(page.locator('#originalPages')).not.toContainText('3333CCC');
 await page.locator('#closeReport').click();
 await page.locator('#printDelivery').click();
 await expect(page.locator('#originalPages')).toContainText('CR001');
 await expect(page.locator('#originalPages')).toContainText('ANA');
 await expect(page.locator('#originalPages')).not.toContainText('CR002');
 await expect(page.locator('#originalPages')).not.toContainText('FR003');
});

test('«Buscar carga» encuentra por observaciones en cargas del aparato y compartidas, y las muestra',async({page})=>{
 const locales=[
  {...local[0],observations:'CENTRO 5+PUERTO+MALA VIDA'},
  {...local[0],id:'LP26-90006',plate:'6666FFF',observations:'ÁTICA*'}
 ];
 const compartidas=[{...remote[0],codigo:'LP26-90007'},{...remote[0],codigo:'LP26-90008'}];
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 // Las observaciones de las compartidas llegan aparte, desde el servidor.
 await page.route('**/src/prueba3-panel-sync.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:
 "export function crearSincronizacionPanel(o){let m=new Map();return {impresas:()=>new Map(),observaciones:()=>m,async sincronizar(){m=new Map([['LP26-90007','PUERTO*'],['LP26-90008','<b>SADA</b>']]);o.render();return {errores:[]}}}}"}));
 const tarjeta="'<div class=\"list-btn p3-remote\">'+r.codigo+(r.observaciones?' Observaciones: '+r.observaciones.replaceAll('<','&lt;'):'')+'</div>'";
 await page.route('**/src/prueba3-tiempos.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:
 "export async function iniciarTiemposPrueba3(){return {remoteRows(){return "+JSON.stringify(compartidas)+".map(x=>({...x,_p3remote:true,id:x.codigo,route:x.ruta,plate:x.matricula}))},status(){return 'Sin iniciar'},badge(){return ''},remoteCard(r){return "+tarjeta+"}}}"}));
 await page.addInitScript(({key,v})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(v))},{key,v:locales});
 await page.goto(url);
 await page.locator('#dailyDate').fill('2026-12-03');
 const cards=page.locator('#loadList .load-entry, #loadList .p3-remote');
 await expect(cards).toHaveCount(4);
 await page.locator('#loadSearch').fill('puerto');
 await expect(cards).toHaveCount(2);
 await expect(page.locator('#loadList')).toContainText('LP26-90001');
 await expect(page.locator('#loadList')).toContainText('Observaciones: PUERTO*');
 await page.locator('#loadSearch').fill('atica');
 await expect(cards).toHaveCount(1);
 await expect(cards).toContainText('LP26-90006');
 await page.locator('#loadSearch').fill('90008');
 await expect(cards).toHaveCount(1);
});
test('0.3.129: «Frío del día» sin las cargas de lácteos, en contador, fichas y listado',async({page})=>{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.route('**/src/prueba3-tiempos.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:"export async function iniciarTiemposPrueba3(){return {remoteRows(){return []},status(){return 'Sin iniciar'},badge(){return ''},remoteCard(){return ''}}}"}));
 page.on('dialog',d=>d.accept());
 const p=(sku,description,location='ZFRIO')=>({sku,description,location,qty:2,unit:'PACK'});
 const carga=(id,driver,products)=>({id,driver,products,date:'23/12/2026',truck:'CR0001AAA',destination:'CORUÑA',plate:'0001AAA',weight:100,refs:products.length,hasCor:true,verified:true,warnings:[],status:'Pendiente',cold:products.filter(x=>x.location==='ZFRIO'),barrels:[]});
 const cargas=[
  carga('LP26-90011','REPARTIDOR NORMAL',[p('A','JAMON FICTICIO'),p('B','QUESO FICTICIO'),p('C','CERVEZA FICTICIA','A00-P01'),p('D','AGUA FICTICIA','A00-P02')]),
  carga('LP26-90012','REPARTIDOR LACTEOS',[p('E','YOGUR FICTICIO'),p('F','NATA FICTICIA')])
 ];
 await page.addInitScript(({key,v})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(v))},{key,v:cargas});
 await page.goto(url);
 await page.locator('#dailyDate').fill('2026-12-23');await page.locator('#dailyRoute').selectOption('CORUÑA');
 await expect(page.locator('#printCold')).toContainText('(1)');
 await page.locator('#printCold').evaluate(b=>b.click()); // el botón solo se ve con sesión de supervisor
 await expect(page.locator('#originalPages .frio-individual')).toHaveCount(1,{timeout:30000});
 await expect(page.locator('#originalPages')).toContainText('QUESO FICTICIO');
 await expect(page.locator('#originalPages')).toContainText('LP26-90011');
 await expect(page.locator('#originalPages')).not.toContainText('LP26-90012');
 await expect(page.locator('body')).toContainText('Lácteos, fuera del frío: LP26-90012.');
});

test('0.3.133: Ferrol, barriles sumados en el listado y una hoja de barriles por repartidor',async({page})=>{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.route('**/src/prueba3-tiempos.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:"export async function iniciarTiemposPrueba3(){return {remoteRows(){return []},status(){return 'Sin iniciar'},badge(){return ''},remoteCard(){return ''}}}"}));
 page.on('dialog',d=>d.accept());
 const barril=(sku,description,qty)=>({sku,description,location:'T01-P01',qty,unit:'BARRIL'});
 const frio={sku:'F',description:'JAMON FICTICIO',location:'ZFRIO',qty:2,unit:'PACK'};
 const carga=(id,driver,cold,barrels,destination='FERROL')=>({id,driver,products:[...cold,...barrels],date:'23/12/2026',truck:(destination==='FERROL'?'FR':'CR')+'0001AAA',destination,plate:'0001AAA',weight:100,refs:1,hasCor:true,verified:true,warnings:[],status:'Pendiente',cold,barrels});
 const cargas=[
  carga('LP26-90021','REPARTIDOR UNO',[frio],[barril('R','RUBIA FICTICIA',3),barril('T','TOSTADA FICTICIA',1)]),
  carga('LP26-90022','REPARTIDOR DOS',[],[barril('R','RUBIA FICTICIA',2)]),
  carga('LP26-90023','REPARTIDOR TRES',[frio],[]),
  carga('LP26-90024','REPARTIDOR CORUNA',[frio],[barril('R','RUBIA FICTICIA',9)],'CORUÑA')
 ];
 await page.addInitScript(({key,v})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(v))},{key,v:cargas});
 await page.goto(url);
 await page.locator('#dailyDate').fill('2026-12-23');await page.locator('#dailyRoute').selectOption('FERROL');
 await page.locator('#printCold').evaluate(b=>b.click());
 const hojas=page.locator('#originalPages .frio-individual');
 await expect(hojas).toHaveCount(4,{timeout:30000});
 await expect(page.locator('#originalPages .fic-barriles')).toHaveCount(2);
 await expect(hojas.nth(2)).toContainText('LP26-90021');await expect(hojas.nth(2)).toContainText('TOTAL: 4 BARRILES');
 await expect(hojas.nth(3)).toContainText('LP26-90022');await expect(hojas.nth(3)).toContainText('TOTAL: 2 BARRILES');
 const filas=page.locator('#originalPages table.barrels tbody tr');
 await expect(filas).toHaveCount(3);
 await expect(filas.nth(0).locator('td')).toHaveText(['R','RUBIA FICTICIA','5','']);
 await expect(filas.nth(2)).toContainText('6');
 // Coruña: ni sumatorio ni hojas de barriles.
 await page.locator('#closeReport').evaluate(b=>b.click());
 await page.locator('#dailyRoute').selectOption('CORUÑA');
 await page.locator('#printCold').evaluate(b=>b.click());
 await expect(hojas).toHaveCount(1,{timeout:30000});
 await expect(page.locator('#originalPages table.barrels, #originalPages .fic-barriles')).toHaveCount(0);
});

test('«Carga controlada» en bloque: elegir el operario de las que no lo tienen, con el módulo real',async({page})=>{
 const userId='u-bloque';
 const scopeReal=createHash('sha256').update(userId).digest('hex').slice(0,24),clave='control_cargas_prueba_integrada_2_visura_'+scopeReal;
 const cargas=['LP26-92001','LP26-92002','LP26-92003'].map((id,i)=>({...local[0],id,pdfHash:String(i+1).repeat(64)}));
 const filas=cargas.map((c,i)=>({id:'c'+i,almacen:'COR_01_COR',codigo:c.id,pdf_hash:c.pdfHash,estado:i?'sin_iniciar':'en_preparacion',operario_id:i?null:'op1',operario_nombre:i?null:'ANA',inicio:i?null:new Date().toISOString(),revision:1}));
 const operarios=['ANA','BEATRIZ','CARLOS','DAVID','ELENA','FELIPE','GLORIA','HUGO','IRENE','JAVIER','LAURA','MARIO'].map((nombre,i)=>({id:'op'+(i+1),almacen:'COR_01_COR',nombre,activo:true}));
 const servidor=`const filas=${JSON.stringify(filas)},ops=${JSON.stringify(operarios)};window.__rpc=[];
 export function createClient(){return {auth:{getUser:async()=>({data:{user:{id:'${userId}'}},error:null}),getSession:async()=>({data:{session:{user:{id:'${userId}'}}},error:null}),onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}}},
  from(t){const q=new Proxy({},{get:(_,k)=>k==='then'?(ok=>ok({data:t==='visura_p3_cargas'?structuredClone(filas):t==='visura_p3_operarios'?ops:[],error:null})):()=>q});return q;},
  rpc:async(n,a)=>{if(n==='kontrola_mi_perfil')return {data:[{id:'${userId}',activo:true,rol:'responsable'}],error:null};
   const f=filas.find(x=>x.codigo===a?.p_codigo);
   if(n==='visura_p3_comando'){window.__rpc.push([a.p_codigo,a.p_tipo,a.p_operario]);f.estado='finalizada';f.fin=new Date().toISOString();return {data:{},error:null};}
   if(n==='visura_p3_asignar_preparador'){window.__rpc.push([a.p_codigo,'preparador',a.p_operario]);f.operario_id=a.p_operario;f.operario_nombre=ops.find(o=>o.id===a.p_operario).nombre;return {data:f.operario_nombre,error:null};}
   return {data:[],error:null};},
  storage:{from(){return {download:async()=>({data:null,error:{message:'no'}})}}}};}`;
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.route('**/vendor/supabase.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:servidor}));
 await page.addInitScript(({clave,cargas})=>{if(!localStorage.getItem(clave))localStorage.setItem(clave,JSON.stringify(cargas))},{clave,cargas});
 await page.goto('/control-cargas-prueba3.html?visura_scope='+scopeReal);
 await page.locator('#dailyDate').fill('2026-12-03');
 await page.locator('#selectAll').click();
 const boton=page.locator('#controlSelected');
 await expect(boton).toHaveText('✓ Carga controlada (3)');
 await boton.click();
 const ventana=page.locator('dialog.p3-bloque');
 await expect(ventana).toContainText('¿Quién ha preparado estas 2 cargas?');
 await expect(ventana).toContainText('LP26-92001');
 await expect(ventana.locator('.p3-ok')).toBeDisabled();
 await ventana.locator('.p3-cancel').click();
 expect(await page.evaluate(()=>window.__rpc)).toEqual([]);
 await boton.click();
 await ventana.getByRole('button',{name:'CARLOS'}).click();
 await expect(ventana.locator('.p3-ok')).toHaveText('✓ Dar por controladas (3) · CARLOS');
 for(const b of ['.p3-ok','.p3-sin','.p3-cancel'])await expect(ventana.locator(b)).toBeInViewport({ratio:1});
 if(process.env.CAPTURA)await page.screenshot({path:process.env.CAPTURA});
 await ventana.locator('.p3-ok').click();
 await expect(page.locator('#feedback')).toContainText('3 de 3 cargas dadas por controladas.');
 expect(await page.evaluate(()=>window.__rpc)).toEqual([['LP26-92001','controlada',null],['LP26-92002','controlada',null],['LP26-92002','preparador','op3'],['LP26-92003','controlada',null],['LP26-92003','preparador','op3']]);
});

test('0.3.135: el dibujo del camión sale al imprimir desde el panel y desde la ficha de la carga',async({page})=>{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.route('**/src/prueba3-tiempos.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:"export async function iniciarTiemposPrueba3(){return {remoteRows(){return []},status(){return 'Sin iniciar'},badge(){return ''},remoteCard(){return ''},async beforeOpen(r,abrir){abrir()}}}"}));
 page.on('dialog',d=>d.accept());
 const doc=await PDFDocument.create(),font=await doc.embedFont(StandardFonts.Helvetica),hoja=doc.addPage([595,842]);
 for(const [t,x,y] of [['Almacén: COR_01_COR',20,800],['M E R C A N C I A',20,760],['Total referencias prod.: 1',20,600]])hoja.drawText(t,{x,y,size:11,font});
 const bytes=[...await doc.save()];
 const carga=(id,plate)=>({id,driver:'REPARTIDOR FICTICIO',plate,truck:'CR'+plate,products:[{sku:'A',description:'CERVEZA FICTICIA',location:'A00-P01',qty:4,unit:'CAJA'},{sku:'K',description:'LICOR FICTICIO',location:'K00-P01',qty:2,unit:'BOTELLA'}],date:'23/12/2026',destination:'CORUÑA',weight:100,refs:2,hasCor:true,verified:true,warnings:[],status:'Pendiente',cold:[],barrels:[]});
 await page.addInitScript(({key,v})=>{window.print=()=>{};try{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(v));}catch{}},{key,v:[carga('LP26-90031','4528MGC'),carga('LP26-90032','0001AAA')]});
 await page.goto(url);
 await page.evaluate(({db,bytes,ids})=>new Promise((ok,no)=>{const r=indexedDB.open(db,1);
  r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('originales'))r.result.createObjectStore('originales');};
  r.onerror=()=>no(r.error);r.onsuccess=()=>{const t=r.result.transaction('originales','readwrite');for(const id of ids)t.objectStore('originales').put({bytes:new Uint8Array(bytes).buffer,type:'application/pdf'},id);t.oncomplete=()=>{r.result.close();ok();};t.onerror=()=>no(t.error);};}),
  {db:'control_cargas_originales_prueba_integrada_2_visura_'+scope,bytes,ids:['LP26-90031','LP26-90032']});
 const impreso=page.frameLocator('#dedicatedPrintFrame');
 const dibujo=()=>impreso.locator('.plano-palets').evaluateAll(l=>l.map(i=>i.naturalWidth>0&&getComputedStyle(i).display==='block'&&i.style.width));
 // Panel: solo la lleva el camión con dibujo.
 await page.locator('#dailyDate').fill('2026-12-23');await page.locator('#dailyRoute').selectOption('CORUÑA');
 await page.locator('#selectVisible').evaluate(b=>b.click());await page.locator('#generateAll').evaluate(b=>b.click());
 await expect(page.locator('#printReport')).toHaveText(/TODO en PDF/,{timeout:30000});
 await page.locator('#printReport').evaluate(b=>b.click());
 await expect(impreso.locator('.batch-summary')).toHaveCount(2,{timeout:30000});
 await expect.poll(dibujo).toEqual(['188mm']);
 // Ficha: la carga suelta sale con la hoja del PDF, la tabla y el dibujo.
 await page.locator('#closeReport').evaluate(b=>b.click());
 await page.evaluate(()=>document.getElementById('dedicatedPrintFrame').remove());
 await page.locator('.list-btn[data-load="LP26-90031"]').evaluate(b=>b.click());
 await expect(page.locator('#detail')).toHaveClass(/show/);
 await page.locator('#detailReport').evaluate(b=>b.click());
 await expect(page.locator('#reportPaper .plano-palets')).toHaveCount(1);
 await page.locator('#printReport').evaluate(b=>b.click());
 await expect(impreso.locator('.original-print-page')).toHaveCount(1,{timeout:30000});
 await expect(impreso.locator('.aisle-table')).toContainText('RETORNABLE');
 await expect.poll(dibujo).toEqual(['188mm']);
});

test('0.3.138: «Eliminar marcadas» quita solo las marcadas y visibles, con sus PDF',async({page})=>{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.route('**/src/prueba3-tiempos.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:"export async function iniciarTiemposPrueba3(){return {remoteRows:()=>[],status:()=>'Sin iniciar',badge:()=>'',remoteCard:()=>''}}"}));
 const cargas=[1,2,3].map(n=>({...local[0],id:'LP26-9000'+n}));
 // Antes de abrir la página: su propio guardado inicial podría pisar los datos de prueba.
 await page.addInitScript(({key,cargas})=>{if(!sessionStorage.getItem('sembrado')){sessionStorage.setItem('sembrado','1');localStorage.setItem(key,JSON.stringify(cargas));}},{key,cargas});
 await page.goto(url);
 await page.evaluate(()=>{document.body.dataset.rol='administrador';});
 await page.locator('#dailyReset').click();
 const cards=page.locator('#loadList .load-entry');
 await expect(cards).toHaveCount(3);
 const boton=page.locator('#clear');
 await expect(boton).toBeDisabled();await expect(boton).toHaveText('Eliminar marcadas (0)');
 await page.locator('input[data-select-id="LP26-90001"]').check();
 await page.locator('input[data-select-id="LP26-90002"]').check();
 await expect(boton).toHaveText('Eliminar marcadas (2)');
 // Lo marcado que no se ve no cuenta.
 await page.locator('#loadSearch').fill('LP26-90002');await expect(boton).toHaveText('Eliminar marcadas (1)');
 let mensaje='';
 page.once('dialog',d=>{mensaje=d.message();void d.dismiss();});await boton.click();
 expect(mensaje).toContain('1 carga');expect(mensaje).toContain('LP26-90002');expect(mensaje).not.toContain('LP26-90001');
 await expect(cards).toHaveCount(1);
 page.once('dialog',d=>void d.accept());await boton.click();
 await expect(page.locator('#feedback')).toContainText('LP26-90002 eliminada');
 await page.locator('#loadSearch').fill('');await expect(cards).toHaveCount(2);
 await page.reload();await page.locator('#dailyReset').click();
 await expect(cards).toHaveCount(2);
 await expect(page.locator('#loadList')).toContainText('LP26-90001');await expect(page.locator('#loadList')).toContainText('LP26-90003');
});

test('0.3.139: «Carga controlada» vuelve solo a la lista si se confirma y se queda si no',async({page})=>{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.route('**/src/prueba3-tiempos.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:"export async function iniciarTiemposPrueba3(){return {beforeOpen:async(r,abrir)=>abrir(),controlled:async()=>window.__hecha,filaDe:()=>null,operarios:()=>[],remoteRows:()=>[],status:()=>'Sin iniciar',badge:()=>'',remoteCard:()=>''}}"}));
 // Antes de abrir la página: su propio guardado inicial podría pisar los datos de prueba.
 await page.addInitScript(({key,cargas})=>{if(!sessionStorage.getItem('sembrado')){sessionStorage.setItem('sembrado','1');localStorage.setItem(key,JSON.stringify(cargas));}},{key,cargas:[local[0]]});
 await page.goto(url);
 await page.locator('#dailyReset').click();
 await expect(page.locator('#loadList .load-entry')).toHaveCount(1);await page.waitForLoadState('networkidle');
 await page.locator('#loadList .list-btn').first().click();
 const detalle=page.locator('#detail');
 await expect(detalle).toHaveClass(/show/);
 await page.evaluate(()=>{window.__hecha=false;});await page.locator('#p3Controlled').click();
 await page.waitForTimeout(200);await expect(detalle).toHaveClass(/show/);
 await page.evaluate(()=>{window.__hecha=true;});await page.locator('#p3Controlled').click();
 await expect(detalle).not.toHaveClass(/show/);
 await expect(page.locator('#loadList .load-entry')).toHaveCount(1);
});
