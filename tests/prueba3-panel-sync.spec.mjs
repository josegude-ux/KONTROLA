import {test,expect} from '@playwright/test';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import {createHash} from 'node:crypto';
// Dos "dispositivos" con ámbitos locales distintos: el B recibe del servidor (simulado) la carga
// que el A publicó, con su PDF original, sin tocar lo que ya tiene.
const scopeB='d'.repeat(24),keyB='control_cargas_prueba_integrada_2_visura_'+scopeB;
const urlB='/control-cargas-prueba3.html?visura_scope='+scopeB;
const tiempos="export async function iniciarTiemposPrueba3(){return {remoteRows(){return []},status(r){return r.status==='Finalizada'?'Finalizada':r.status==='En preparación'?'En preparación':'Sin iniciar'},badge(r){return '<span>'+r.status+'</span>'},remoteCard(r){return '<div>'+r.codigo+'</div>'},syncCopies(){return Promise.resolve()},beforeOpen(r,open){open()}}}";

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
function servidorFalso(filas,pdfs){
 // Sustituye el SDK de Supabase: solo responde lecturas y cuenta cualquier intento de escritura.
 return `
 const filas=${JSON.stringify(filas)};const pdfs=${JSON.stringify(pdfs)};
 window.__srv={consultas:0,descargas:[],escrituras:0};
 const w=()=>{window.__srv.escrituras++;return Promise.resolve({data:null,error:null});};
 export function createClient(){return {
  auth:{getUser:async()=>({data:{user:{id:'u-b'}},error:null})},
  from(t){const q={select(){return q},eq(){return q},gte(){return q},order(){return q},
   limit(){window.__srv.consultas++;return Promise.resolve({data:t==='kontrola_cargas'?filas:[],error:null})},
   insert:w,update:w,upsert:w,delete:w};return q;},
  rpc:w,
  storage:{from(){return {download:async p=>{window.__srv.descargas.push(p);const b=Uint8Array.from(atob(pdfs[p]),c=>c.charCodeAt(0));return {data:new Blob([b],{type:'application/pdf'}),error:null};},upload:w,remove:w};}}
 };}`;
}
async function abrir(page,filas,pdfs){
 await page.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='blob:'||u.protocol==='data:'?r.continue():r.abort()});
 await page.route('**/src/prueba3-tiempos.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:tiempos}));
 await page.route('**/vendor/supabase.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:servidorFalso(filas,pdfs)}));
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
 await expect.poll(()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'[]').length,keyB),{timeout:15000}).toBe(1);
 const loads=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),keyB);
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
 expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).length,keyB)).toBe(1);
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
 const loads=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),keyB);
 expect(loads).toEqual([propia]);
 expect((await page.evaluate(()=>window.__srv)).descargas).toEqual([]);
});
