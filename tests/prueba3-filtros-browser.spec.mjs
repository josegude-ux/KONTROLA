import {test,expect} from '@playwright/test';
const scope='a'.repeat(24),key='control_cargas_prueba_integrada_2_visura_'+scope;
const url='/control-cargas-prueba3.html?visura_scope='+scope;
const local=[
 {id:'LP26-90001',date:'03/12/2026',route:'CORUÑA',plate:'1111AAA',operator:'LOCAL',weight:100,refs:1,verified:true,products:[{sku:'A',qty:1}],status:'Pendiente'},
 {id:'LP26-90002',date:'04/12/2026',route:'FERROL',plate:'2222BBB',operator:'OTRO',weight:200,refs:2,verified:true,products:[{sku:'B',qty:1}],status:'Finalizada'}
];
const remote=[
 {codigo:'LP26-90003',fecha_carga:'03/12/2026',ruta:'CORUÑA',matricula:'3333CCC',operario_nombre:'ANA',estado:'sin_iniciar',peso_kg:300},
 {codigo:'LP26-90004',fecha_carga:'04/12/2026',ruta:'FERROL',matricula:'4444DDD',operario_nombre:'LUIS',estado:'finalizada',peso_kg:400},
 {codigo:'LP26-90005',ruta:'CORUÑA',matricula:'5555EEE',operario_nombre:'ANA',estado:'en_preparacion',peso_kg:500}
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
 await page.locator('#dailyRoute').selectOption('FERROL');await expect(cards()).toHaveCount(2);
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

// Regression: 27 existing loads, no legacy route, readonly recovery from original PDF.
import {PDFDocument,StandardFonts} from 'pdf-lib';
test('27 cargas sin route: selector fijo, recuperación PDF sin reimportación y datos intactos',async({page})=>{
 page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log('BROWSER',m.text())});
 page.on('pageerror',e=>console.log('PAGEERROR',e.message));
 console.log('WEBKIT FEATURES',await page.evaluate(()=>({iterator:typeof globalThis.Iterator,iteratorMap:typeof globalThis.Iterator?.prototype?.map,iteratorToArray:typeof globalThis.Iterator?.prototype?.toArray,fromBase64:typeof Uint8Array.fromBase64,fromHex:typeof Uint8Array.fromHex,withResolvers:typeof Promise.withResolvers,getOrInsert:typeof Map.prototype.getOrInsertComputed,transfer:typeof ArrayBuffer.prototype.transfer})));
 page.on('requestfailed',q=>console.log('REQUESTFAILED',new URL(q.url()).pathname,q.failure()?.errorText));
 const fixtures=Array.from({length:27},(_,i)=>({id:'LP26-'+(91000+i),date:'03/12/2026',route:'',plate:'1111AAA',operator:'LOCAL',weight:100,refs:1,verified:true,products:[{sku:'A',qty:1}],status:'Pendiente',warehouse:'COR_01_COR',...(i<10?{destination:'CORUÑA'}:i<20?{source:'F'+(91000+i)+'.pdf'}:{}),...(i===0?{destination:'CORUÑA',truck:'FR999'}:{})}));
 const shared=[{codigo:'LP26-92001',ruta:'FERROL',almacen:'COR_01_COR',estado:'sin_iniciar'},{codigo:'LP26-92002',ruta:'',almacen:'COR_01_COR',estado:'sin_iniciar'}];
 const doc=await PDFDocument.create();const pg=doc.addPage();const font=await doc.embedFont(StandardFonts.Helvetica);pg.drawText('LP26-91020 Camion: FR123',{x:40,y:700,font,size:12});const bytes=Array.from(await doc.save());
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.route('**/src/prueba3-tiempos.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:"export async function iniciarTiemposPrueba3(){return {remoteRows(){return "+JSON.stringify(shared)+".map(x=>({...x,_p3remote:true,id:x.codigo,route:x.ruta}))},status(){return 'Sin iniciar'},badge(){return '<span>FICTICIO</span>'},remoteCard(r){return '<div class=\"p3-remote\">'+r.codigo+'</div>'}}}"}));
 await page.goto(url);
 await page.evaluate(async({key,fixtures,bytes,scope})=>{
  localStorage.setItem(key,JSON.stringify(fixtures));
  await new Promise((resolve,reject)=>{const req=indexedDB.open('control_cargas_originales_prueba_integrada_2_visura_'+scope,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('originales'))req.result.createObjectStore('originales')};req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result;const tx=db.transaction('originales','readwrite');tx.objectStore('originales').put({format:'VISURA_R7_PDF_BYTES_V1',name:'original.pdf',type:'application/pdf',bytes:new Uint8Array(bytes)},'LP26-91020');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)}})
 },{key,fixtures,bytes,scope});
 await page.reload();
 const cards=()=>page.locator('#loadList .load-entry, #loadList .p3-remote');
 await expect(cards()).toHaveCount(29);
 await expect(page.locator('#dailyRoute option')).toHaveText(['Todas las rutas','Coruña','Ferrol','Sin ruta identificada']);
 await page.locator('#dailyRoute').selectOption('FERROL');
 await expect(cards()).toHaveCount(12,{timeout:30000});
 await expect(page.locator('#dailyCounts .d-cell').first()).toContainText('11');
 await page.locator('#selectVisible').click();
 await expect(page.locator('input[data-select-id]:checked')).toHaveCount(11);
 await page.locator('#clearSelection').click();
 await page.locator('#dailyRoute').selectOption('CORUÑA');await expect(cards()).toHaveCount(10);
 await page.locator('#dailyRoute').selectOption('SIN_RUTA_IDENTIFICADA');await expect(cards()).toHaveCount(7);
 await page.locator('#dailyReset').click();
 await page.locator('#loadSearch').fill('coruna');await expect(cards()).toHaveCount(10);
 expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBe(JSON.stringify(fixtures));
 const persisted=await page.evaluate(async(scope)=>await new Promise((resolve,reject)=>{const q=indexedDB.open('control_cargas_originales_prueba_integrada_2_visura_'+scope,1);q.onsuccess=()=>{const db=q.result;const tx=db.transaction('originales','readonly');const g=tx.objectStore('originales').get('LP26-91020');g.onsuccess=()=>resolve(Array.from(g.result.bytes));g.onerror=()=>reject(g.error);tx.oncomplete=()=>db.close()};q.onerror=()=>reject(q.error)}),scope);
 expect(persisted).toEqual(bytes);
});
