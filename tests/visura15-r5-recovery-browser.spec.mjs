import {test,expect} from '@playwright/test';
import {PDFDocument,StandardFonts} from 'pdf-lib';

async function fixturePdf(){
 const pdf=await PDFDocument.create();
 const font=await pdf.embedFont(StandardFonts.Helvetica);
 const page=pdf.addPage([1000,800]);
 const line=(value,x,y,size=11)=>page.drawText(value,{x,y,size,font});
 line('Almacén: COR_02_FER',20,770);
 line('Fecha carga: 07/12/2026',20,750);
 line('LP26-91501',20,735);
 line('Camion: FR009',20,720);
 line('Observaciones: Prueba de recuperación R5',20,690);
 line('Peso carga: 1250',20,705);
 line('M E R C A N C I A',20,680,14);
 line('Total referencias prod. 1',20,560);
 line('TOTAL:',500,560);
 line('2',700,560);
 return Buffer.from(await pdf.save());
}

test('R5 recuperación: arranque, importación PDF, IndexedDB y persistencia',async({page})=>{
 const scope='e'.repeat(24),errors=[];
 page.on('pageerror',e=>errors.push('pageerror: '+e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});
 await page.setViewportSize({width:390,height:844});
 await page.goto('/lab/visura-prepara-impresion-r5.html?visura_scope='+scope);
 await expect(page.locator('#installedVersion')).toHaveText('PRUEBA INTEGRADA 3');
 await expect(page.locator('#feedback')).toBeVisible();
 await expect(page.locator('#pdfs')).toBeAttached();
 await expect(page.locator('#pdfs')).toBeEnabled();
 expect(errors).toEqual([]);
 await page.locator('#pdfs').evaluate(el=>el.addEventListener('change',()=>{window.__r5FileChange=(window.__r5FileChange||0)+1}));
 const pdf=await fixturePdf();
 await page.locator('#pdfs').setInputFiles({name:'R5-LP26-91501.pdf',mimeType:'application/pdf',buffer:pdf});
 await expect.poll(()=>page.evaluate(()=>window.__r5FileChange||0)).toBe(1);
 await expect.poll(()=>page.locator('#feedback').innerText(),{timeout:20000}).not.toBe('Puedes seleccionar varias hojas de carga desde Archivos o OneDrive.');
 await expect(page.locator('#feedback')).toContainText('1 nuevas',{timeout:20000});
 await expect(page.locator('#loadList')).toContainText('LP26-91501');
 await expect(page.locator('#nLoads')).toHaveText('1');
 const stored=await page.evaluate(async scope=>new Promise((resolve,reject)=>{
  const req=indexedDB.open('control_cargas_originales_prueba_integrada_2_'+scope);
  req.onsuccess=()=>{const db=req.result;if(!db.objectStoreNames.contains('originales')){db.close();resolve({exists:false,reason:'store missing'});return;}
   const tx=db.transaction('originales','readonly'),get=tx.objectStore('originales').get('LP26-91501');
   get.onsuccess=()=>resolve({exists:!!get.result,bytes:get.result?.size||0,type:get.result?.type||''});
   get.onerror=()=>reject(get.error);tx.oncomplete=()=>db.close();
  };req.onerror=()=>reject(req.error);
 }),scope);
 expect(stored.exists).toBe(true);
 expect(stored.bytes).toBeGreaterThan(0);
 await page.reload();
 await expect(page.locator('#nLoads')).toHaveText('1');
 await expect(page.locator('#loadList')).toContainText('LP26-91501');
 expect(errors).toEqual([]);
});
