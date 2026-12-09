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
  line('Observaciones: Prueba de arranque R5',20,690);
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

test('R5: arranque real, motor visible e importación PDF sin errores de inicialización',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.setViewportSize({width:390,height:844});
  const scope='d'.repeat(24);
  await page.goto('/lab/visura-prepara-impresion-r5.html?visura_scope='+scope);
  await expect(page.locator('#loadList')).toBeVisible();
  await expect(page.locator('#pdfs')).toHaveCount(1);
  await expect(page.locator('#pdfs')).toBeEnabled();
  const pdf=await fixturePdf();
  await page.locator('#pdfs').setInputFiles({name:'R5-LP26-91501.pdf',mimeType:'application/pdf',buffer:pdf});
  await expect(page.locator('#feedback')).toContainText('1 nuevas',{timeout:15000});
  await expect(page.locator('#loadList')).toContainText('LP26-91501',{timeout:15000});
  await expect(page.locator('#nLoads')).toHaveText('1');
  expect(errors).toEqual([]);
  const db=await page.evaluate(async name=>new Promise((resolve,reject)=>{
    const req=indexedDB.open(name);
    req.onsuccess=()=>{const db=req.result;const tx=db.transaction('originales','readonly');const get=tx.objectStore('originales').get('LP26-91501');get.onsuccess=()=>{resolve({exists:!!get.result,bytes:get.result?.size||0});db.close()};get.onerror=()=>reject(get.error)};
    req.onerror=()=>reject(req.error);
  }),'control_cargas_originales_prueba_integrada_2_'+scope);
  expect(db.exists).toBe(true);
  expect(db.bytes).toBeGreaterThan(0);
  await page.reload();
  await expect(page.locator('#loadList')).toContainText('LP26-91501');
  expect(errors).toEqual([]);
});
