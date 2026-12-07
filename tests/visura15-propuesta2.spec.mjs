import {test,expect} from '@playwright/test';
const scope='b'.repeat(24),key='control_cargas_prueba_integrada_2_visura_'+scope;
const url='/control-cargas-prueba3.html?visura_scope='+scope;
const loads=[
 {id:'LP26-91001',date:'07/12/2026',truck:'CR009',destination:'CORUÑA',route:'NORTE',plate:'1111AAA',operator:'ANA',weight:1250,refs:18,verified:true,products:[{sku:'A',qty:1}],status:'Pendiente'},
 {id:'LP26-91002',date:'07/12/2026',truck:'FR012',destination:'FERROL',route:'SUR',plate:'2222BBB',operator:'LUIS',weight:850,refs:12,verified:true,products:[{sku:'B',qty:1}],status:'Finalizada'},
 {id:'LP26-91003',date:'07/12/2026',truck:'CR010',destination:'CORUÑA',route:'CENTRO',plate:'3333CCC',operator:'ANA',weight:400,refs:5,verified:false,products:[],warnings:['Referencia sin verificar'],status:'En preparación'}
];
async function prepare(page){
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.route('**/src/prueba3-tiempos.mjs',r=>r.fulfill({status:200,contentType:'text/javascript',body:
 "export async function iniciarTiemposPrueba3(){return {remoteRows(){return []},status(r){return r.status==='Finalizada'?'Finalizada':r.status==='En preparación'?'En preparación':'Sin iniciar'},badge(r){return '<span class=\\"p3-label\\">'+r.status+'</span>'},remoteCard(r){return '<div>'+r.codigo+'</div>'}}}"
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
  await expect(page.locator('#nWeight')).toHaveText('2.500');
  await expect(page.locator('#nIncidents')).toHaveText('1');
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
