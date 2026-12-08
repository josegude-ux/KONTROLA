import {test,expect} from '@playwright/test';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import {createHash} from 'node:crypto';
const scope='b'.repeat(24),key='control_cargas_prueba_integrada_2_visura_'+scope;
const url='/control-cargas-prueba3.html?visura_scope='+scope;
const importScope='c'.repeat(24),importKey='control_cargas_prueba_integrada_2_visura_'+importScope;
const importUrl='/control-cargas-prueba3.html?visura_scope='+importScope;
const loads=[
 {id:'LP26-91001',date:'07/12/2026',truck:'CR009',destination:'CORUÑA',route:'NORTE',plate:'1111AAA',operator:'ANA',weight:1250,refs:18,verified:true,products:[{sku:'A',qty:1}],status:'Pendiente'},
 {id:'LP26-91002',date:'07/12/2026',truck:'FR012',destination:'FERROL',route:'SUR',plate:'2222BBB',operator:'LUIS',weight:850,refs:12,verified:true,products:[{sku:'B',qty:1}],status:'Finalizada'},
 {id:'LP26-91003',date:'07/12/2026',truck:'CR010',destination:'CORUÑA',route:'CENTRO',plate:'3333CCC',operator:'ANA',weight:400,refs:5,verified:false,products:[],warnings:['Referencia sin verificar'],status:'En preparación'}
];

async function emptyPage(page){
 await page.route('**/*',r=>{const url=new URL(r.request().url());return url.hostname==='127.0.0.1'||url.protocol==='blob:'||url.protocol==='data:'?r.continue():r.abort()});
 await page.route('**/src/prueba3-tiempos.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:
  "export async function iniciarTiemposPrueba3(){return {remoteRows(){return []},status(r){return r.status==='Finalizada'?'Finalizada':r.status==='En preparación'?'En preparación':'Sin iniciar'},badge(r){return '<span>'+r.status+'</span>'},remoteCard(r){return '<div>'+r.codigo+'</div>'},syncCopies(){return Promise.resolve()},beforeOpen(r,open){open()}}}"
 }));
 await page.goto(importUrl);
}
async function makeRealPdf(){
 const pdf=await PDFDocument.create();
 const font=await pdf.embedFont(StandardFonts.Helvetica);
 const page=pdf.addPage([1000,800]);
 const line=(value,x,y,size=11)=>page.drawText(value,{x,y,size,font});
 line('Almacén: COR_01_COR',20,770);
 line('Fecha carga: 07/12/2026',20,750);
 line('LP26-91004',20,735);
 line('Camion: CR009',20,720);
 line('Observaciones: Acceso lateral',20,690);
 line('Peso carga: 1250',20,705);
 line('M E R C A N C I A',20,680,14);
 line('A101-1 PRD0000001',90,630);
 line('Producto de prueba',300,630);
 line('2',700,630);
 line('CAJA',900,630);
 line('Total referencias prod. 1',20,560);
 line('TOTAL:',500,560);
 line('2',700,560);
 return Buffer.from(await pdf.save());
}

async function prepare(page){
 await page.route('**/*',r=>{const url=new URL(r.request().url());return url.hostname==='127.0.0.1'||url.protocol==='blob:'||url.protocol==='data:'?r.continue():r.abort()});
 await page.route('**/src/prueba3-tiempos.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:
 "export async function iniciarTiemposPrueba3(){return {remoteRows(){return []},status(r){return r.status==='Finalizada'?'Finalizada':r.status==='En preparación'?'En preparación':'Sin iniciar'},badge(r){return '<span>'+r.status+'</span>'},remoteCard(r){return '<div>'+r.codigo+'</div>'},syncCopies(){return Promise.resolve()},beforeOpen(r,open){open()}}}"
 }));
 await page.goto(url);
 await page.evaluate(({key,loads})=>localStorage.setItem(key,JSON.stringify(loads)),{key,loads});
 await page.reload();
 await expect(page.locator('#loadList .load-entry')).toHaveCount(3);
}
for(const viewport of [{name:'desktop',width:1440,height:1000},{name:'mobile',width:390,height:844}]){
 test('propuesta 2 '+viewport.name+': distribución, contadores y funciones existentes',async({page})=>{
  await page.setViewportSize({width:viewport.width,height:viewport.height});
  await prepare(page);
  await expect(page.locator('#p3StandaloneHead')).toBeVisible();
  if(viewport.name==='desktop')await expect(page.locator('.load-table-head')).toBeVisible();
  else await expect(page.locator('.load-table-head')).toBeHidden();
  const original=await page.evaluate(key=>localStorage.getItem(key),key);
  await expect(page.locator('#nLoads')).toHaveText('3');
  await expect(page.locator('#nRefs')).toHaveText('35');
  await expect(page.locator('#nWeight')).toHaveText('2500');
  await expect(page.locator('#nIncidents')).toHaveText('1');
  await expect(page.locator('#nImported')).toHaveText('2');
  await expect(page.locator('#incidentsLink')).toBeVisible();
  await page.locator('#incidentsLink').click();
  await expect(page.locator('#incidentPanel')).toBeVisible();
  await expect(page.locator('#incidentPanelContent')).toContainText('LP26-91003');
  await page.locator('#closeIncidentPanel').click();
  await expect(page.locator('#incidentPanel')).toBeHidden();
  await expect(page.locator('#destinationCounters')).toContainText('CORUÑA');
  await expect(page.locator('#destinationCounters')).toContainText('FERROL');
  await expect(page.locator('#destinationCounters .destination-counter.coruna strong')).toHaveText('2');
  await expect(page.locator('#destinationCounters .destination-counter.ferrol strong')).toHaveText('1');
  await expect(page.locator('#loadSearch')).toBeVisible();
  await page.locator('#loadSearch').fill('LP26-91002');
  await expect(page.locator('#loadList .load-entry')).toHaveCount(1);
  await page.locator('#dailyReset').click();
  await expect(page.locator('#loadList .load-entry')).toHaveCount(3);
  await page.locator('#selectVisible').click();
  await expect(page.locator('input[data-select-id]:checked')).toHaveCount(3);
  await page.locator('#clearSelection').click();
  await expect(page.locator('input[data-select-id]:checked')).toHaveCount(0);
  const geometry=await page.evaluate(()=>{
   const rect=id=>{const r=document.querySelector(id).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}};
   return {viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,head:rect('#p3StandaloneHead'),daily:rect('#dailyPanel'),prep:rect('#prepTools'),loads:rect('.loads-panel'),cards:rect('.cards')};
  });
  expect(geometry.scrollWidth).toBeLessThanOrEqual(viewport.width+1);
  if(viewport.name==='desktop')expect(geometry.daily.x).toBeGreaterThan(geometry.prep.x);
  else expect(geometry.daily.y).toBeGreaterThan(geometry.prep.y);
  expect(geometry.loads.width).toBeGreaterThan(250);
  const after=await page.evaluate(key=>localStorage.getItem(key),key);
  expect(after).toBe(original);
  expect(JSON.parse(after)).toHaveLength(3);
  await page.screenshot({path:'artifacts/visura15-'+viewport.name+'.png',fullPage:true});
 });
}

test('destino individual: edición, contadores y persistencia',async({page})=>{
 await page.setViewportSize({width:390,height:844}); await prepare(page);
 await expect(page.locator('#loadList')).toContainText('Destino: CORUÑA');
 await page.locator('[data-action="destination"][data-id="LP26-91001"]').click();
 const dest=page.locator('select.load-destination[data-destination-id="LP26-91001"]');
 await expect(dest).toBeVisible(); await dest.selectOption('FERROL');
 await expect(page.locator('#destinationCounters .destination-counter.ferrol strong')).toHaveText('2');
 await page.reload(); await expect(page.locator('#loadList')).toContainText('Destino: FERROL');
 await expect(page.locator('#destinationCounters .destination-counter.ferrol strong')).toHaveText('2');
});
test('PDF real: importación, original íntegro en IndexedDB y preparación para imprimir',async({page})=>{
 const diagnostics=[];
 page.on('pageerror',error=>diagnostics.push('pageerror: '+error.message));
 page.on('console',message=>{if(message.type()==='error')diagnostics.push('console: '+message.text())});
 await page.setViewportSize({width:1440,height:1000});
 await emptyPage(page);
 const apis=await page.evaluate(()=>({fileArrayBuffer:typeof File.prototype.arrayBuffer,blobArrayBuffer:typeof Blob.prototype.arrayBuffer,cryptoSubtle:typeof crypto.subtle,digest:typeof crypto.subtle?.digest,matchAll:typeof ''.matchAll,arrayFrom:typeof Array.from,fileReader:typeof FileReader,worker:typeof Worker,readableStream:typeof ReadableStream,readableStreamAsyncIterator:typeof ReadableStream?.prototype?.[Symbol.asyncIterator]}));
 diagnostics.push('apis='+JSON.stringify(apis));
 const canvasProbe=await page.evaluate(async()=>{const canvas=document.createElement('canvas');canvas.width=8;canvas.height=8;const context=canvas.getContext('2d',{alpha:false});if(!context)return {ok:false,reason:'no 2d context'};context.fillStyle='#fff';context.fillRect(0,0,8,8);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)return {ok:false,reason:'toBlob null'};const url=URL.createObjectURL(blob);const image=new Image();const result=await new Promise(resolve=>{image.onload=()=>resolve({ok:true,type:blob.type,size:blob.size,width:image.naturalWidth});image.onerror=()=>resolve({ok:false,type:blob.type,size:blob.size,url});image.src=url});URL.revokeObjectURL(url);return result});
 diagnostics.push('canvasProbe='+JSON.stringify(canvasProbe));
 await page.evaluate(()=>{window.__VISURA_TEST_DIAGNOSTICS=true});
 const bytes=await makeRealPdf();
 await page.setInputFiles('#pdfs',{name:'LP26-91004.pdf',mimeType:'application/pdf',buffer:bytes});
 await expect.poll(()=>page.locator('#feedback').innerText(),{timeout:10000}).toMatch(/nuevas|No importados/);
 const feedback=await page.locator('#feedback').innerText();
 expect(feedback+'\\n'+diagnostics.join('\\n'),'diagnóstico de importación PDF').toContain('1 nuevas');
 expect(feedback).toContain('1 importadas sin incidencias');
 await expect(page.locator('#nImported')).toHaveText('1');
 await expect(page.locator('#loadList')).toContainText('Observaciones: Acceso lateral');
 await expect(page.locator('#nIncidents')).toHaveText('0');
 await expect(page.locator('#incidentsLink')).toBeHidden();

 await expect(page.locator('#loadList .load-entry')).toHaveCount(1,{timeout:5000});
 const loads=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)||'[]'),importKey);
 expect(loads).toHaveLength(1);
 expect(loads[0].id).toBe('LP26-91004');
 expect(loads[0].verified).toBe(true);
 expect(loads[0].weight).toBe(1250);
 const stored=await page.evaluate(async({scope,id})=>new Promise((resolve,reject)=>{
  const request=indexedDB.open('control_cargas_originales_prueba_integrada_2_visura_'+scope,1);
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result;
   if(!db.objectStoreNames.contains('originales')){db.close();reject(new Error('No existe el almacén originales'));return;}
   const tx=db.transaction('originales','readonly');
   const get=tx.objectStore('originales').get(id);
   get.onerror=()=>{db.close();reject(get.error)};
   get.onsuccess=async()=>{
    const stored=get.result;
    if(!stored){db.close();reject(new Error('No se guardó el PDF original'));return;}
    const file=stored.bytes?new Blob([stored.bytes],{type:stored.type||'application/pdf'}):stored.blob||stored;
    const buffer=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsArrayBuffer(file)});
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),b=>b.toString(16).padStart(2,'0')).join('');
    resolve({size:file.size,type:file.type,name:stored.name||file.name||'',digest});
    db.close();
   };
  };
 }),{scope:importScope,id:'LP26-91004'});
 expect(stored.size).toBe(bytes.length);
 expect(stored.type).toBe('application/pdf');
 expect(stored.name).toBe('LP26-91004.pdf');
 expect(stored.digest).toBe(createHash('sha256').update(bytes).digest('hex'));
 await page.locator('#loadList .load-entry').click();
 await expect(page.locator('#detail')).toHaveClass(/show/);
 await page.evaluate(()=>{window.__visuraPrintCalled=false;window.__visuraAlert='';window.print=()=>{window.__visuraPrintCalled=true};window.alert=message=>{window.__visuraAlert=String(message)};});
 await page.locator('#detailReport').click();
 await expect(page.locator('#reportScreen')).toHaveClass(/show/);
 await page.locator('#printReport').click();
 await expect.poll(()=>page.evaluate(()=>!!window.__visuraAlert||document.querySelectorAll('#originalPages .original-print-page img').length>0),{timeout:10000}).toBe(true);
 const printOutcome=await page.evaluate(()=>({alert:window.__visuraAlert,images:document.querySelectorAll('#originalPages .original-print-page img').length,called:window.__visuraPrintCalled}));
 expect(printOutcome.alert,'diagnóstico de preparación de impresión: '+diagnostics.join('\\n')).toBe('');
 expect(printOutcome.images).toBe(1);
 await expect.poll(()=>page.evaluate(()=>window.__visuraPrintCalled)).toBe(true);
 await expect(page.locator('#originalPages img')).toHaveAttribute('alt','Hoja de carga original: mercancía 1');
});


test('conjunto multi-PDF: una estructura inválida no aborta las cargas válidas',async({page})=>{
 await page.setViewportSize({width:1440,height:1000});
 await emptyPage(page);
 const batchScope='d'.repeat(24),batchKey='control_cargas_prueba_integrada_2_visura_'+batchScope;
 const batchUrl='/control-cargas-prueba3.html?visura_scope='+batchScope;
 const ids=['LP26-92001','LP26-92002','LP26-92003'];
 const batchLoads=ids.map((id,index)=>({
  id,date:'08/12/2026',truck:'CR00'+(index+1),destination:'CORUÑA',route:'NORTE',
  plate:'4444AAA',operator:'ANA',weight:500,refs:1,verified:true,
  products:[{sku:'A'+index,qty:2,unit:'CAJA',location:'A101-1',description:'Producto sintético '+index}],
  actualTotal:2,declaredTotal:2,hasCor:true,cold:[],barrels:[],status:'Pendiente',
  source:id+'.pdf',observations:'',warnings:[]
 }));
 const validPdf=await makeRealPdf();
 await page.goto(batchUrl);
 await page.evaluate(async({key,loads,scope,validPdfBytes,ids})=>{
  localStorage.setItem(key,JSON.stringify(loads));
  const dbName='control_cargas_originales_prueba_integrada_2_visura_'+scope;
  const db=await new Promise((resolve,reject)=>{
   const request=indexedDB.open(dbName,1);
   request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('originales'))request.result.createObjectStore('originales')};
   request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  await new Promise((resolve,reject)=>{
   const tx=db.transaction('originales','readwrite'),store=tx.objectStore('originales');
   store.put({bytes:Uint8Array.from(validPdfBytes).buffer,name:ids[0]+'.pdf',type:'application/pdf'},ids[0]);
   store.put({bytes:new TextEncoder().encode('esto no es un PDF').buffer,name:ids[1]+'.pdf',type:'application/pdf'},ids[1]);
   store.put({bytes:Uint8Array.from(validPdfBytes).buffer,name:ids[2]+'.pdf',type:'application/pdf'},ids[2]);
   tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
  });
  db.close();
 },{key:batchKey,loads:batchLoads,scope:batchScope,validPdfBytes:Array.from(validPdf),ids});
 await page.reload();
 await expect(page.locator('#loadList .load-entry')).toHaveCount(3);
 await page.locator('#selectAll').click();
 await expect(page.locator('#generateAll')).toBeEnabled();
 await page.locator('#generateAll').click();
 await expect(page.locator('#reportScreen')).toHaveClass(/show/);
 await expect(page.locator('#originalPages .batch-load')).toHaveCount(3);
 await expect(page.locator('#originalPages .batch-load .original-print-page img')).toHaveCount(2);
 await expect(page.locator('#originalPages')).toContainText('PREPARACIÓN NO GENERADA');
 await expect(page.locator('#originalPages')).toContainText(ids[1]);
 await expect(page.locator('#originalPages')).toContainText('Invalid PDF structure');
 await expect(page.locator('#feedback')).toContainText('2 de 3 cargas');
 await expect(page.locator('#feedback')).toContainText(ids[1]);
 await expect(page.locator('#printReport')).toBeEnabled();
});
