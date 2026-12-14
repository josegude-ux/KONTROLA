import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chromium,webkit} from "playwright";
import {getDocument} from "pdfjs-dist/legacy/build/pdf.mjs";

const source=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
const match=source.match(/function printDocument\(content\)\s*\{[\s\S]*?return \x60<!doctype html><html lang="es"><head><meta charset="utf-8"><title>[\s\S]*?<style>([\s\S]*?)<\/style>/);
assert.ok(match,"No se pudo extraer el CSS real del documento de impresión");
const css=match[1];

test("Chromium: respeta originales, resúmenes y SIN UBICACIÓN sin páginas vacías",async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage();
  const summary=(name,withMissing=false)=>'<section class="batch-summary"><div class="report-paper"><h1>'+name+'</h1><h2>PRODUCTOS</h2><table><thead><tr><th>Referencia</th><th>Descripción</th><th>Cantidad</th></tr></thead><tbody>'+Array.from({length:12},(_,i)=>'<tr><td>REF-'+i+'</td><td>Producto de prueba '+i+'</td><td>2</td></tr>').join('')+'</tbody></table>'+(withMissing?'<section class="report-warning"><h2>SIN UBICACIÓN</h2><p>Productos pendientes de ubicación</p><ul><li>REF-SIN-01 · Producto sin ubicación uno</li><li>REF-SIN-02 · Producto sin ubicación dos</li></ul></section>':'')+'<p class="report-foot">Fin del listado</p></div></section>';
  const html='<!doctype html><html lang="es"><head><meta charset="utf-8"><style>'+css+'</style></head><body><div class="batch-load"><section class="original-print-page"><h1>ORIGINAL LP26-PRUEBA-01</h1></section>'+summary('PREPARACIÓN LP26-PRUEBA-01',true)+'</div><div class="batch-load">'+summary('PREPARACIÓN LP26-PRUEBA-02')+'</div></body></html>';
  await page.setContent(html,{waitUntil:"load"});
  const bytes=await page.pdf({format:"A4",printBackground:true,preferCSSPageSize:true});
  const task=getDocument({data:new Uint8Array(bytes),disableWorker:true});
  const pdf=await task.promise;
  const pages=[];
  for(let n=1;n<=pdf.numPages;n++){
   const p=await pdf.getPage(n),c=await p.getTextContent();
   pages.push(c.items.map(x=>x.str).join(" "));
  }
  await task.destroy();
  assert.equal(pages.length,3,"debe producir original + resumen 1 + resumen 2, sin hojas extra");
  assert.match(pages[0],/ORIGINAL LP26-PRUEBA-01/);
  assert.match(pages[1],/PREPARACIÓN LP26-PRUEBA-01/);
  assert.match(pages[1],/SIN UBICACIÓN/);
  assert.match(pages[1],/REF-SIN-02/);
  assert.match(pages[2],/PREPARACIÓN LP26-PRUEBA-02/);
  assert.doesNotMatch(pages[2],/REF-SIN-01/);
 }finally{await browser.close();}
});


test("WebKit: aplica las reglas CSS de impresión para evitar cortes y saltos redundantes",async()=>{
 const browser=await webkit.launch({headless:true});
 try{
  const page=await browser.newPage();
  await page.setContent('<!doctype html><html><head><style>'+css+'</style></head><body><section class="batch-summary"><section class="report-warning"><ul><li>Incidencia</li></ul></section><div class="report-missing">Sin ubicación</div></section><div class="batch-blank"></div></body></html>');
  await page.emulateMedia({media:"print"});
  const styles=await page.evaluate(()=>{
   const read=(selector)=>{const e=document.querySelector(selector);const s=getComputedStyle(e);return {breakInside:s.breakInside,breakBefore:s.breakBefore,breakAfter:s.breakAfter};};
   return {summary:read(".batch-summary"),warning:read(".report-warning"),item:read(".report-warning li"),missing:read(".report-missing"),blank:read(".batch-blank")};
  });
  assert.equal(styles.summary.breakInside,"avoid");
  assert.equal(styles.warning.breakInside,"avoid");
  assert.equal(styles.item.breakInside,"avoid");
  assert.equal(styles.missing.breakInside,"avoid");
  assert.notEqual(styles.blank.breakBefore,"page");
  assert.equal(styles.blank.breakAfter,"page");
 }finally{await browser.close();}
});
