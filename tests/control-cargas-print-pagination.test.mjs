import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const html=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
const printCss=html.slice(html.indexOf("function printDocument(content)"),html.indexOf("async function printPrepared"));

test("los listados de preparación evitan dividir el resumen y el bloque SIN UBICACIÓN",()=>{
  assert.match(printCss,/\.batch-summary\{[^}]*break-inside:avoid/);
  assert.match(printCss,/\.report-warning\{[^}]*break-inside:avoid/);
  assert.match(printCss,/\.report-missing\{[^}]*break-inside:avoid/);
  assert.match(printCss,/\.report-warning li\{[^}]*break-inside:avoid/);
});

test("la impresión compacta reserva espacio para que SIN UBICACIÓN no pase a una página aislada",()=>{
  assert.match(printCss,/\.report-paper th,\.report-paper td\{[^}]*font-size:8\.5px/);
  assert.match(printCss,/\.report-warning p\{[^}]*font-size:8px/);
  assert.match(printCss,/\.report-missing\{[^}]*font-size:8px/);
});

test("la página blanca de doble cara no introduce un salto anterior redundante",()=>{
  const blank=printCss.match(/\.batch-blank\{([^}]*)\}/)?.[1]||"";
  assert.match(blank,/break-after:page/);
  assert.doesNotMatch(blank,/break-before/);
});
