import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../control-cargas-prueba3.html',import.meta.url),'utf8');
const css=source.match(/<style>([\\s\\S]*?)<\\/style>/)?.[1];
if(!css)throw new Error('No se encuentra CSS de PRUEBA_3');
test('cabecera de detalle permanece fija durante scroll en iPhone y escritorio',async({page})=>{
 for(const viewport of [{width:390,height:844},{width:1366,height:768}]){
  await page.setViewportSize(viewport);
  await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;overflow:hidden}#detail{position:fixed;inset:0;overflow:auto;background:#f2f5f9}.wrap{padding:18px}.panel{height:650px;background:white;margin:0 0 16px;padding:20px;border-radius:18px}</style><style>${css}</style><main class="screen show" id="detail"><header class="detail-head"><button class="back" id="back">← Volver a cargas</button><h2>LP26-23343</h2><div>CLIENTE DE PRUEBA</div></header><div class="wrap"><section class="panel" id="content">Información de carga</section><section class="panel">Resumen</section><section class="panel">Historial</section></div></main>`);
  const head=page.locator('.detail-head'),back=page.locator('#back'),content=page.locator('#content');
  await expect(back).toBeVisible();
  const before=await content.boundingBox();
  await page.locator('#detail').evaluate(el=>el.scrollTo(0,500));
  await expect.poll(async()=>(await head.boundingBox()).y).toBe(0);
  await expect(back).toBeVisible();
  const after=await content.boundingBox();
  expect(after.y).toBeLessThan(before.y-300);
  expect((await head.boundingBox()).height).toBeGreaterThan(80);
 }
});
