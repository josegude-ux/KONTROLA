import {test,expect} from '@playwright/test';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import {createHash} from 'node:crypto';
// Dos "dispositivos" con ámbitos locales distintos: el B recibe del servidor (simulado) la carga
// que el A publicó, con su PDF original, sin tocar lo que ya tiene.
const scopeB='d'.repeat(24),keyB='control_cargas_prueba_integrada_2_visura_'+scopeB;
const urlB='/control-cargas-prueba3.html?visura_scope='+scopeB;
const tiempos="export async function iniciarTiemposPrueba3(){return {remoteRows(){return []},status(r){return r.status==='Finalizada'?'Finalizada':r.status==='En preparación'?'En preparación':'Sin iniciar'},badge(r){return '<span>'+r.status+'</span>'},remoteCard(r){return '<div>'+r.codigo+'</div>'},syncCopies(){return Promise.resolve()},beforeOpen(r,open){open()}}}";

// Las cargas de hace más de 3 días pasan al archivo del aparato (src/almacen-cargas.mjs).
const archivadas=page=>page.evaluate(s=>import('/src/almacen-cargas.mjs').then(m=>m.cargasArchivadas(s)),'_visura_'+scopeB);
// Todas las del aparato: a mano + archivo.
const guardadas=async page=>(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'[]'),keyB)).concat(await archivadas(page));
async function pdfCarga(codigo){
 const pdf=await PDFDocument.create();
 const font=await pdf.embedFont(StandardFonts.Helvetica);
 const page=pdf.addPage([1000,800]);
 const line=(v,x,y,size=11)=>page.drawText(v,{x,y,size,font});
 line('Almacén: COR_01_COR',20,770);line('Fecha carga: 07/12/2026',20,750);line(codigo,20,735);
 line('Camion: CR009',20,720);line('Peso carga: 1250',20,705);line('M E R C A N C I A',20,680,14);
 line('A101-1 PRD0000001',90,630);line('Producto de prueba',300,630);line('2',700,630);line('CAJA',900,630);
 line('Total referencias prod. 1',20,560);line('TOTAL:',500,560);line('2',700,560);
 return Buffer.from(await pdf.save());
}
function servidorFalso(filas,pdfs,{rol='administrador',ajustes=[],descartadas=[]}={}){
 // Sustituye el SDK de Supabase. Lecturas: filas y PDF dados. Escrituras: solo las del flujo
 // normal de publicación (reserva, subida, publicación), que quedan registradas para comprobarlas.
 return `
 const filas=${JSON.stringify(filas)};const pdfs=${JSON.stringify(pdfs)};const rol=${JSON.stringify(rol)};const ajustes=${JSON.stringify(ajustes)};const descartadas=${JSON.stringify(descartadas)};
 window.__srv={consultas:0,descargas:[],escrituras:0,rpc:[],subidas:[],publicadas:[],ajustes:[]};
 const w=()=>{window.__srv.escrituras++;return Promise.resolve({data:null,error:null});};
 export function createClient(){return {
  auth:{getUser:async()=>({data:{user:{id:'u-b'}},error:null})},
  from(t){const q={select(){return q},eq(){return q},gte(){return q},order(){return q},
   in(k,v){if(t==='visura_f3a_estados')return descartadas==='caido'?Promise.resolve({data:null,error:{message:'caido'}}):Promise.resolve({data:descartadas.filter(c=>v.includes(c)).map(lp=>({lp,estado:'descartada'})),error:null});return Promise.resolve({data:filas.filter(f=>v.includes(f.codigo)).map(f=>({codigo:f.codigo})),error:null})},
   limit(){window.__srv.consultas++;return Promise.resolve({data:t==='kontrola_cargas'?filas:t==='visura_p3_ajustes'?ajustes:[],error:null})},
   insert:w,update:w,upsert:w,delete:w};return q;},
  rpc:async(n,a)=>{window.__srv.rpc.push(n);
   if(n==='kontrola_mi_perfil')return {data:[{id:'u-b',activo:true,rol}],error:null};
   if(n==='kontrola_reservar_importacion_preparacion')return {data:[{out_id:'i-'+a.p_codigo,out_documento_ruta:'documentos/'+a.p_codigo+'/'+a.p_hash+'.pdf',out_estado:'reservada'}],error:null};
   if(n==='kontrola_publicar_preparacion'){window.__srv.publicadas.push(a.p_carga.codigo);filas.push({codigo:a.p_carga.codigo});return {data:[{out_codigo:a.p_carga.codigo,out_revision:1}],error:null};}
   if(n==='visura_p3_guardar_ajuste'){window.__srv.ajustes.push([a.p_codigo,a.p_campo,a.p_valor]);return {data:[{out_codigo:a.p_codigo}],error:null};}
   return w();},
  storage:{from(){return {download:async p=>{window.__srv.descargas.push(p);const b=Uint8Array.from(atob(pdfs[p]),c=>c.charCodeAt(0));return {data:new Blob([b],{type:'application/pdf'}),error:null};},upload:async p=>{window.__srv.subidas.push(p);return {error:null};},remove:w};}}
 };}`;
}
async function abrir(page,filas,pdfs,opciones){
 await page.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='blob:'||u.protocol==='data:'?r.continue():r.abort()});
 await page.route('**/src/prueba3-tiempos.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:tiempos}));
 await page.route('**/vendor/supabase.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:servidorFalso(filas,pdfs,opciones)}));
 await page.goto(urlB);
}

test('Dispositivo B recibe la carga publicada con su PDF, sin duplicar ni escribir en el servidor',async({page})=>{
 const errores=[];page.on('pageerror',e=>errores.push(e.message));
 const bytes=await pdfCarga('LP26-91004');
 const hash=createHash('sha256').update(bytes).digest('hex');
 const ruta='documentos/LP26-91004/'+hash+'.pdf';
 const hoy=new Date().toISOString().slice(0,10);
 const filas=[{codigo:'LP26-91004',fecha:hoy,documento_ruta:ruta,documento_hash:hash,archivado:false,almacen:'COR_01_COR'}];
 await abrir(page,filas,{[ruta]:bytes.toString('base64')});
 await expect.poll(()=>guardadas(page).then(l=>l.length),{timeout:15000}).toBe(1);
 const loads=await guardadas(page);
 expect(loads[0].id).toBe('LP26-91004');
 expect(loads[0].pdfHash).toBe(hash);
 expect(loads[0].origen).toBe('servidor');
 expect(loads[0].products.length).toBeGreaterThan(0);
 await expect(page.locator('#feedback')).toContainText('Recibida 1 carga del servidor');
 // PDF original guardado íntegro en el dispositivo.
 const guardado=await page.evaluate(async scope=>new Promise((res,rej)=>{const r=indexedDB.open('control_cargas_originales_prueba_integrada_2_visura_'+scope,1);r.onsuccess=()=>{const g=r.result.transaction('originales').objectStore('originales').get('LP26-91004');g.onsuccess=()=>res(g.result?.bytes?.byteLength||0);g.onerror=()=>rej(g.error)};r.onerror=()=>rej(r.error)}),scopeB);
 expect(guardado).toBe(bytes.length);
 // Segunda ronda al volver a la app: no duplica ni vuelve a descargar.
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 await page.waitForTimeout(1500);
 expect((await guardadas(page)).length).toBe(1);
 const srv=await page.evaluate(()=>window.__srv);
 expect(srv.descargas).toEqual([ruta]);
 expect(srv.escrituras).toBe(0);
 expect(errores).toEqual([]);
});

test('Una carga que ya existe en el dispositivo no se sustituye',async({page})=>{
 const bytes=await pdfCarga('LP26-91005');
 const hash=createHash('sha256').update(bytes).digest('hex');
 const ruta='documentos/LP26-91005/'+hash+'.pdf';
 const hoy=new Date().toISOString().slice(0,10);
 const propia={id:'LP26-91005',date:'07/12/2026',route:'MI RUTA',destination:'FERROL',weight:1,refs:1,verified:true,products:[{sku:'X',qty:1}],status:'Pendiente',pdfHash:'e'.repeat(64)};
 await page.addInitScript(({k,v})=>{if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify([v]))},{k:keyB,v:propia});
 await abrir(page,[{codigo:'LP26-91005',fecha:hoy,documento_ruta:ruta,documento_hash:hash,archivado:false,almacen:'COR_01_COR'}],{[ruta]:bytes.toString('base64')});
 await page.waitForTimeout(3000);
 const loads=await guardadas(page);
 expect(loads).toEqual([propia]);
 expect((await page.evaluate(()=>window.__srv)).descargas).toEqual([]);
});

test('iPhone: una carga importada en el panel se publica en el servidor',async({page})=>{
 const bytes=await pdfCarga('LP26-91006');
 const hash=createHash('sha256').update(bytes).digest('hex');
 await abrir(page,[],{});
 await expect.poll(()=>page.evaluate(()=>window.__srv?.rpc.length??-1)).toBeGreaterThanOrEqual(0);
 await page.setInputFiles('#pdfs',{name:'LP26-91006.pdf',mimeType:'application/pdf',buffer:bytes});
 await expect(page.locator('#feedback')).toContainText('Publicado en el servidor: LP26-91006',{timeout:15000});
 const srv=await page.evaluate(()=>window.__srv);
 expect(srv.publicadas).toEqual(['LP26-91006']);
 expect(srv.subidas).toEqual(['documentos/LP26-91006/'+hash+'.pdf']);
 expect(srv.escrituras).toBe(0);
});

test('Una carga que se quedó sin publicar en el aparato se envía al abrir el panel',async({page})=>{
 const bytes=await pdfCarga('LP26-91007');
 const hash=createHash('sha256').update(bytes).digest('hex');
 const hoy=new Date();const dd=String(hoy.getDate()).padStart(2,'0'),mm=String(hoy.getMonth()+1).padStart(2,'0');
 const carga={id:'LP26-91007',warehouse:'COR_01_COR',date:dd+'/'+mm+'/'+hoy.getFullYear(),plate:'1111AAA',route:'R1',weight:1250,refs:1,verified:true,actualTotal:2,
  products:[{sku:'PRD0000001',description:'Producto de prueba',location:'A101-1',qty:2,unit:'CAJA'}],status:'Pendiente',pdfHash:hash,updatedAt:'2026-01-01T00:00:00Z'};
 await page.addInitScript(({k,v,scope,b64})=>{
  if(localStorage.getItem(k))return;
  localStorage.setItem(k,JSON.stringify([v]));
  const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer;
  const r=indexedDB.open('control_cargas_originales_prueba_integrada_2_visura_'+scope,1);
  r.onupgradeneeded=()=>r.result.createObjectStore('originales');
  r.onsuccess=()=>{r.result.transaction('originales','readwrite').objectStore('originales').put({bytes,name:'x.pdf',type:'application/pdf'},v.id);};
 },{k:keyB,v:carga,scope:scopeB,b64:bytes.toString('base64')});
 await abrir(page,[],{});
 await expect(page.locator('#feedback')).toContainText('Enviada al servidor 1 carga que faltaba',{timeout:15000});
 const srv=await page.evaluate(()=>window.__srv);
 expect(srv.publicadas).toEqual(['LP26-91007']);
 expect(srv.subidas).toEqual(['documentos/LP26-91007/'+hash+'.pdf']);
 // La carga del aparato no cambia.
 expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),keyB)).toEqual([carga]);
});

test('Una carga descartada en el aparato no se envía',async({page})=>{
 const bytes=await pdfCarga('LP26-91009');
 const hash=createHash('sha256').update(bytes).digest('hex');
 const hoy=new Date();const dd=String(hoy.getDate()).padStart(2,'0'),mm=String(hoy.getMonth()+1).padStart(2,'0');
 const carga={id:'LP26-91009',warehouse:'COR_01_COR',date:dd+'/'+mm+'/'+hoy.getFullYear(),plate:'1111AAA',route:'R1',weight:1250,refs:1,verified:true,actualTotal:2,
  products:[{sku:'PRD0000001',description:'Producto de prueba',location:'A101-1',qty:2,unit:'CAJA'}],status:'Pendiente',pdfHash:hash,updatedAt:'2026-01-01T00:00:00Z',estado_descarte:'descartada'};
 await page.addInitScript(({k,v,scope,b64})=>{
  if(localStorage.getItem(k))return;
  localStorage.setItem(k,JSON.stringify([v]));
  const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer;
  const r=indexedDB.open('control_cargas_originales_prueba_integrada_2_visura_'+scope,1);
  r.onupgradeneeded=()=>r.result.createObjectStore('originales');
  r.onsuccess=()=>{r.result.transaction('originales','readwrite').objectStore('originales').put({bytes,name:'x.pdf',type:'application/pdf'},v.id);};
 },{k:keyB,v:carga,scope:scopeB,b64:bytes.toString('base64')});
 await abrir(page,[],{});
 await page.waitForTimeout(3000);
 expect((await page.evaluate(()=>window.__srv)).publicadas).toEqual([]);
});

test('Un operario no publica cargas desde el panel',async({page})=>{
 const bytes=await pdfCarga('LP26-91008');
 await abrir(page,[],{},{rol:'operario'});
 await page.waitForTimeout(500);
 await page.setInputFiles('#pdfs',{name:'LP26-91008.pdf',mimeType:'application/pdf',buffer:bytes});
 await expect(page.locator('#feedback')).toContainText('no publicado en el servidor',{timeout:15000});
 expect((await page.evaluate(()=>window.__srv)).publicadas).toEqual([]);
});

const cargaLocal=(id,extra={})=>({id,date:'07/12/2026',truck:'CR009',destination:'CORUÑA',route:'NORTE',plate:'1111AAA',weight:1250,refs:18,verified:true,products:[{sku:'A',qty:1}],status:'Pendiente',origen:'servidor',...extra});

test('Destino cambiado a mano: se envía al servidor',async({page})=>{
 await page.addInitScript(({k,v})=>{if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify(v))},{k:keyB,v:[cargaLocal('LP26-91010')]});
 await abrir(page,[],{});
 await page.locator('#dailyRoute').selectOption({index:1});
 await page.locator('#dailyDate').fill('');
 await page.locator('#dailyDate').dispatchEvent('input');
 const select=page.locator('[data-destination-id="LP26-91010"]').last();
 await select.selectOption('FERROL',{force:true});
 await expect.poll(()=>page.evaluate(()=>window.__srv.ajustes)).toEqual([['LP26-91010','destino','FERROL']]);
 expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k))[0].destination,keyB)).toBe('FERROL');
});

test('Destino cambiado en otro aparato: se aplica en este',async({page})=>{
 await page.addInitScript(({k,v})=>{if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify(v))},{k:keyB,v:[cargaLocal('LP26-91011')]});
 await abrir(page,[],{},{ajustes:[{codigo:'LP26-91011',destino:'FERROL',ruta:null,actualizado_en:new Date().toISOString()}]});
 await expect(page.locator('#feedback')).toContainText('Actualizado 1 destino o ruta cambiado en otro aparato',{timeout:15000});
 const r=await page.evaluate(k=>JSON.parse(localStorage.getItem(k))[0],keyB);
 expect(r.destination).toBe('FERROL');
 expect(r.route).toBe('NORTE');
 expect((await page.evaluate(()=>window.__srv)).ajustes).toEqual([]);
});

// 0.3.125: al volver a subir una hoja que ya está en el aparato solo se pregunta si consta descartada.
for(const [nombre,descartadas,preguntas] of [
 ['no descartada: no pregunta',[],0],
 ['descartada en el servidor: pregunta',['LP26-91004'],1],
 ['servidor sin respuesta: no pregunta','caido',0],
])test('Subir PDF · '+nombre,async({page})=>{
 const errores=[],dialogos=[];page.on('pageerror',e=>errores.push(e.message));
 page.on('dialog',d=>{dialogos.push(d.message());void d.dismiss();});
 const bytes=await pdfCarga('LP26-91004'),hash=createHash('sha256').update(bytes).digest('hex');
 const ruta='documentos/LP26-91004/'+hash+'.pdf',hoy=new Date().toISOString().slice(0,10);
 await abrir(page,[{codigo:'LP26-91004',fecha:hoy,documento_ruta:ruta,documento_hash:hash,archivado:false,almacen:'COR_01_COR'}],{[ruta]:bytes.toString('base64')},{descartadas});
 await expect.poll(()=>guardadas(page).then(l=>l.length),{timeout:15000}).toBe(1);
 const nueva=await pdfCarga('LP26-91005');
 await page.locator('#pdfs').setInputFiles([{name:'a.pdf',mimeType:'application/pdf',buffer:bytes},{name:'b.pdf',mimeType:'application/pdf',buffer:nueva}]);
 await expect.poll(()=>guardadas(page).then(l=>l.length),{timeout:15000}).toBe(2);
 await expect(page.locator('#pdfs')).toBeEnabled();
 expect(dialogos.length).toBe(preguntas);
 if(preguntas)expect(dialogos[0]).toContain('LP26-91004 está descartada en el servidor');
 expect((await guardadas(page)).map(r=>r.id).sort()).toEqual(['LP26-91004','LP26-91005']);
 expect(errores).toEqual([]);
});
