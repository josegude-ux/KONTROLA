import {test,expect} from '@playwright/test';
import {createHash} from 'node:crypto';
const scope='a'.repeat(24),key='visura_prepara_r7_cargas_'+scope,op='visura_prepara_r7_operarios_'+scope;
const bytes=Buffer.from('%PDF-1.4\n% synthetic fixture, not a renderable document\n%%EOF');
const hash=createHash('sha256').update(bytes).digest('hex');
const rows=['CORUÑA','FERROL',''].map((destination,i)=>({id:'LP26-1000'+i,destination,driver:'FICTICIO '+i,plate:'1234ABC',date:'03/12/2026',weight:100,refs:1,verified:true,hasCor:true,warehouse:'COR_01_COR',operator:'TEST',observations:'FICTICIO',pdfHash:hash,products:[{sku:'PRD0000001',location:'ZFRIO',description:'FICTICIO',qty:1,unit:'CAJA'}],cold:[{location:'ZFRIO',description:'FICTICIO',qty:1,unit:'CAJA'}],status:'Pendiente'}));
const url='/lab/visura-prepara-impresion-r7.html?visura_scope='+scope;
test('filtros, selección, retirada, recuperación y persistencia real',async({page,context})=>{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 page.on('dialog',d=>d.accept());
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.evaluate(({key,op,rows})=>{localStorage.setItem(key,JSON.stringify(rows));localStorage.setItem(op,JSON.stringify(['TEST']))},{key,op,rows});
 await page.reload();await page.locator('#dailyReset').click();
 await expect(page.locator('.load-entry')).toHaveCount(3);
 await page.locator('#reviewCoruna').click();await expect(page.locator('.load-entry')).toHaveCount(1);
 await page.locator('#selectVisible').click();await expect(page.locator('input[data-select-id]:checked')).toHaveCount(1);
 await page.locator('#reviewFerrol').click();await expect(page.locator('.load-entry')).toHaveCount(1);
 await page.locator('[data-review-destination="PENDIENTE"]').click();await expect(page.locator('.load-entry')).toHaveCount(1);
 await page.locator('#reviewAll').click();await page.locator('#clearSelection').click();
 await page.locator('#selectAll').click();await expect(page.locator('input[data-select-id]:checked')).toHaveCount(3);
 await page.locator('#clearSelection').click();await page.locator('#reviewCoruna').click();await page.locator('#selectVisible').click();
 await page.locator('#clear').click();await expect(page.locator('.load-entry')).toHaveCount(0);
 await page.reload();await page.locator('#dailyReset').click();await expect(page.locator('.load-entry')).toHaveCount(2);
 await page.locator('#restoreRetired').click();await expect(page.locator('.load-entry')).toHaveCount(3);
 await page.locator('#refreshOperational').click();await page.locator('[data-operational="pending"]').click();await expect(page.locator('.load-entry')).toHaveCount(3);
 await page.locator('[data-operational="all"]').click();
 await page.locator('#openStats').click();await expect(page.locator('#statsScreen')).toBeVisible();await page.locator('#closeStats').click();
 await page.locator('[data-load="LP26-10000"]').click();await page.locator('#loadRoute').fill('RUTA TEST');await page.locator('#saveRoute').click();
 await page.locator('#start').click();await page.locator('#finish').click();await page.locator('#back').click();
 await page.close();const next=await context.newPage();await next.goto(url);await next.locator('#dailyReset').click();
 await expect(next.locator('.load-entry')).toHaveCount(3);
 const persisted=await next.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 expect(persisted.find(r=>r.id==='LP26-10000').status).toBe('Finalizada');
 expect(persisted.find(r=>r.id==='LP26-10000').route).toBe('RUTA TEST');
 expect(errors).toEqual([]);
});
test('IndexedDB: originales ficticios tras recarga y reapertura',async({page,context})=>{
 await page.goto(url);
 await page.evaluate(async({scope,bytes})=>{await new Promise((ok,fail)=>{const q=indexedDB.open('visura_prepara_r7_originales_'+scope,1);q.onupgradeneeded=()=>q.result.createObjectStore('originales');q.onerror=()=>fail(q.error);q.onsuccess=()=>{const db=q.result,tx=db.transaction('originales','readwrite');tx.objectStore('originales').put(new Blob([Uint8Array.from(bytes)],{type:'application/pdf'}),'LP26-10000');tx.oncomplete=()=>{db.close();ok()};tx.onerror=()=>fail(tx.error)}})},{scope,bytes:[...bytes]});
 const read=async p=>p.evaluate(async scope=>{const blob=await new Promise((ok,fail)=>{const q=indexedDB.open('visura_prepara_r7_originales_'+scope,1);q.onerror=()=>fail(q.error);q.onsuccess=()=>{const db=q.result,tx=db.transaction('originales'),r=tx.objectStore('originales').get('LP26-10000');r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);tx.oncomplete=()=>db.close()}});return Array.from(new Uint8Array(await blob.arrayBuffer()))},scope);
 await page.reload();expect(await read(page)).toEqual([...bytes]);await page.close();const next=await context.newPage();await next.goto(url);expect(await read(next)).toEqual([...bytes]);
});


test('36+ controles interactivos, frío, originales y recuperación IDB - sin datos reales',async({page,context})=>{
 const browserErrors=[],clicked=new Set();
 page.on('pageerror',e=>browserErrors.push(e.message));
 page.on('dialog',d=>d.accept());
 await page.addInitScript(()=>{window.print=()=>queueMicrotask(()=>window.dispatchEvent(new Event('afterprint')))});
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto(url);
 await page.evaluate(({key,op,rows})=>{localStorage.setItem(key,JSON.stringify(rows));localStorage.setItem(op,JSON.stringify(['TEST']))},{key,op,rows});
 await page.evaluate(async({scope,bytes})=>{
  await new Promise((ok,fail)=>{const q=indexedDB.open('visura_prepara_r7_originales_'+scope,1);q.onupgradeneeded=()=>q.result.createObjectStore('originales');q.onerror=()=>fail(q.error);q.onsuccess=()=>{const db=q.result,tx=db.transaction('originales','readwrite');tx.objectStore('originales').put(new File([Uint8Array.from(bytes)],'original-ficticio.pdf',{type:'application/pdf'}),'LP26-10000');tx.oncomplete=()=>{db.close();ok()};tx.onerror=()=>fail(tx.error)}})
 },{scope,bytes:[...bytes]});
 const readOriginal=async p=>p.evaluate(async scope=>{
  const blob=await new Promise((ok,fail)=>{const q=indexedDB.open('visura_prepara_r7_originales_'+scope,1);q.onerror=()=>fail(q.error);q.onsuccess=()=>{const db=q.result,tx=db.transaction('originales','readonly'),r=tx.objectStore('originales').get('LP26-10000');r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);tx.oncomplete=()=>db.close()}});
  return blob?Array.from(new Uint8Array(await blob.arrayBuffer())):null;
 },scope);
 const original=await readOriginal(page);
 expect(original).toEqual([...bytes]);
 await page.reload();await page.locator('#dailyReset').click();clicked.add('dailyReset');
 const tap=async(sel,name=sel)=>{await page.locator(sel).first().click({timeout:9000});clicked.add(name)};
 await tap('#dailyToday');await tap('#refreshOperational');
 for(const k of ['all','pending','generated','review','closed','incident'])await tap('[data-operational="'+k+'"]');
 for(const k of ['Todas','Verificadas','Con incidencias','Pendiente','En curso','Finalizada'])await tap('[data-filter="'+k+'"]');
 for(const k of ['CORUÑA','FERROL','TODOS','PENDIENTE'])await tap('[data-review-destination="'+k+'"]');
 await tap('#selectAll');await tap('#selectVisible');await tap('#clearSelection');
 await page.locator('#dailyReset').click();await page.locator('#reviewAll').click();
 await page.locator('input[data-select-id="LP26-10000"]').check();
 await tap('#printPlates');await expect(page.locator('#reportScreen')).toBeVisible();
 await tap('#printReport');await tap('#closeReport');
 await tap('#printDelivery');await expect(page.locator('#reportScreen')).toBeVisible();
 const frio=await page.locator('#originalPages').innerHTML();
 expect(frio).toContain('FICTICIO');
 await page.locator('#closeReport').click();
 await tap('[data-load="LP26-10000"]');await expect(page.locator('#detail')).toBeVisible();
 await page.locator('#loadRoute').fill('RUTA PRUEBA');await tap('#saveRoute');
 await page.locator('#newOperator').fill('FICTICIO DOS');await tap('#addOperator');
 await tap('#start');await tap('#finish');
 await page.locator('#editStart').fill('2026-12-03T08:00');
 await page.locator('#editEnd').fill('2026-12-03T09:00');
 await tap('#saveHours');await tap('#detailReport');
 await expect(page.locator('#reportScreen')).toBeVisible();
 await page.locator('#closeReport').click();await tap('#back');
 await tap('#openStats');await expect(page.locator('#statsScreen')).toBeVisible();
 await tap('#statsPrint');await tap('#statsExport');await tap('#closeStats');
 await tap('#backup');
 await page.waitForFunction(()=>!document.querySelector('#backup')?.disabled,null,{timeout:10000});
 await page.locator('input[data-select-id="LP26-10000"]').check();
 await tap('#clear');await tap('#restoreRetired');
 await page.locator('input[data-select-id="LP26-10000"]').check();
 await tap('#printDelivery');await expect(page.locator('#originalPages')).toContainText('FICTICIO');
 expect(await page.locator('#originalPages').innerHTML()).toBe(frio);
 await page.locator('#closeReport').click();
 expect(clicked.size).toBeGreaterThanOrEqual(36);
 expect(await readOriginal(page)).toEqual(original);
 const immutable=x=>x.map(r=>({id:r.id,pdfHash:r.pdfHash,products:r.products,cold:r.cold,driver:r.driver,plate:r.plate,destination:r.destination,weight:r.weight,date:r.date})).sort((a,b)=>a.id.localeCompare(b.id));
 expect(immutable(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key))).toEqual(immutable(rows));
 await page.reload();await page.locator('#dailyReset').click();
 expect(await readOriginal(page)).toEqual(original);
 await page.close();
 const reopened=await context.newPage();await reopened.goto(url);await reopened.locator('#dailyReset').click();
 expect(await readOriginal(reopened)).toEqual(original);
 expect(immutable(await reopened.evaluate(k=>JSON.parse(localStorage.getItem(k)),key))).toEqual(immutable(rows));
 expect(browserErrors).toEqual([]);
 console.log('VISURA_PR115_CONTROLES='+clicked.size+' FRIO=PASS ORIGINALES=PASS IDB=PASS');
});


test('DIAGNOSTICO_IDB_WEBKIT: almacenamiento texto, bytes, blob y file',async({page})=>{
 await page.goto(url);
 const probe=await page.evaluate(async()=>{
  const results={url:location.href,secure:isSecureContext,hasIndexedDB:typeof indexedDB!=='undefined'};
  for(const [kind,value] of [
   ['texto','PRUEBA'],
   ['bytes',new Uint8Array([37,80,68,70,45])],
   ['blob',new Blob([new Uint8Array([37,80,68,70,45])],{type:'application/pdf'})],
   ['file',new File([new Uint8Array([37,80,68,70,45])],'prueba.pdf',{type:'application/pdf'})]
  ]){
   let db;
   try{
    db=await new Promise((ok,fail)=>{
     const q=indexedDB.open('visura_r7_diag_'+kind,1);
     q.onupgradeneeded=()=>q.result.createObjectStore('originales');
     q.onsuccess=()=>ok(q.result);
     q.onerror=()=>fail(new Error('open '+(q.error?.name||'unknown')+' '+(q.error?.message||'')));
     q.onblocked=()=>fail(new Error('open blocked'));
    });
    results[kind]=await new Promise(ok=>{
     let t,req;let settled=false;
     const done=x=>{if(settled)return;settled=true;ok(x)};
     try{
      t=db.transaction('originales','readwrite');
      req=t.objectStore('originales').put(value,'id');
      req.onerror=()=>done('REQUEST_FAIL '+(req.error?.name||'null')+' '+(req.error?.message||''));
      t.onerror=()=>done('TX_FAIL '+(t.error?.name||'null')+' '+(t.error?.message||''));
      t.onabort=()=>done('TX_ABORT '+(t.error?.name||'null')+' '+(t.error?.message||''));
      t.oncomplete=()=>done('PASS');
     }catch(e){done('SYNC_FAIL '+(e?.name||'null')+' '+(e?.message||''))}
    });
   }catch(e){results[kind]='OPEN_FAIL '+(e?.name||'null')+' '+(e?.message||'')}
   finally{db?.close()}
  }
  return results;
 });
 console.log('VISURA_IDB_DIAG='+JSON.stringify(probe));
 expect(probe.texto).toBe('PASS');
});
