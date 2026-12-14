import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const globalCss=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const source=readFileSync(new URL('../control-cargas-prueba3.html',import.meta.url),'utf8');
const standaloneCss=source.match(/<style>([\\s\\S]*?)<\\/style>/)?.[1];
if(!standaloneCss)throw new Error('No se encuentra el CSS de Control de Cargas PRUEBA_3');
test('botones Volver visibles y táctiles en móvil y escritorio',async({page})=>{
 for(const viewport of [{width:390,height:844},{width:1280,height:900}]){
  await page.setViewportSize(viewport);
  await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${globalCss}\\n${standaloneCss}</style><div id="shell"><header class="topbar"><button class="topbar-back">← Volver</button><button class="brand-button">VISURA</button></header></div><section class="detail-head"><button class="back">← Volver a cargas</button><h2>LP26-23343</h2></section>`);
  const global=page.locator('.topbar-back'),detail=page.locator('.back');
  for(const button of [global,detail]){
   await expect(button).toBeVisible();
   const box=await button.boundingBox();
   expect(box.height).toBeGreaterThanOrEqual(48);
   const style=await button.evaluate(el=>({fontSize:getComputedStyle(el).fontSize,fontWeight:getComputedStyle(el).fontWeight,bg:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color,border:getComputedStyle(el).borderWidth}));
   expect(parseFloat(style.fontSize)).toBeGreaterThanOrEqual(15);
   expect(Number(style.fontWeight)).toBeGreaterThanOrEqual(800);
   expect(parseFloat(style.border)).toBeGreaterThanOrEqual(1);
  }
  await expect(global).toHaveText('← Volver');
  await expect(detail).toHaveText('← Volver a cargas');
 }
});
