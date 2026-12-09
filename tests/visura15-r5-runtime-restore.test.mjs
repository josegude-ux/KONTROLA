import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const html=readFileSync(new URL("../lab/visura-prepara-impresion-r5.html",import.meta.url),"utf8");
const script=html.match(/<script>([\s\S]*?)<\/script>/i)?.[1]||"";

test("R5 publicado contiene un documento y un módulo JavaScript íntegros",()=>{
 assert.match(html,/<\/body>\s*<\/html>\s*$/i);
 assert.ok(script.length>10000,"el script operativo completo debe estar presente");
 assert.doesNotThrow(()=>new Function(script),"el JavaScript R5 debe parsear sin SyntaxError");
});

test("R5 conserva el importador PDF original y activa el flujo de importación",()=>{
 assert.ok(html.includes('id="pdfs" type="file"'));
 assert.ok(script.includes("async function readPdf(file)"));
 assert.ok(script.includes("let importing=false,generating=false,lastImportErrors=[];"));
 assert.ok(script.includes("$('pdfs').addEventListener('change',async e=>"));
 assert.ok(script.includes("const incoming=await readPdf(file)"));
 assert.ok(script.includes("await guardarOriginal(incoming.id,file)"));
 assert.ok(script.includes("import(\'../vendor/pdf.min.mjs\')"));
 assert.ok(!script.includes("cdnjs.cloudflare.com/ajax/libs/pdf.js"),"la PWA debe usar el PDF.js local precargado");
});

test("la separación por usuario y almacén alcanza registros, operarios y PDF originales",()=>{
 assert.ok(script.includes("const VISURA_SCOPE=/^[a-f0-9]{24}$/.test"));
 assert.ok(script.includes("const KEY='control_cargas_prueba_integrada_2_'+VISURA_SCOPE;"));
 assert.ok(script.includes("const OPKEY='control_cargas_operarios_prueba_2_'+VISURA_SCOPE;"));
 assert.ok(script.includes("const DB_NAME='control_cargas_originales_prueba_integrada_2_'+VISURA_SCOPE"));
});
