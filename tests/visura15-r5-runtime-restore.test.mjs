import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const html=readFileSync(new URL("../lab/visura-prepara-impresion-r5.html",import.meta.url),"utf8");
const script=html.match(/<script>([\\s\\S]*?)<\\/script>/i)?.[1]||"";

test("R5 publicado contiene un documento y un módulo JavaScript íntegros",()=>{
 assert.match(html,/<\\/body>\\s*<\\/html>\\s*$/i);
 assert.ok(script.length>10000,"el script operativo completo debe estar presente");
 assert.doesNotThrow(()=>new Function(script),"el JavaScript R5 debe parsear sin SyntaxError");
});

test("R5 conserva el importador PDF original y activa el flujo de importación",()=>{
 assert.match(html,/id="pdfs" type="file"/);
 assert.match(script,/async function readPdf\\(file\\)/);
 assert.match(script,/let importing=false,generating=false,lastImportErrors=\\[\\];/);
 assert.match(script,/\\$\\('pdfs'\\)\\.addEventListener\\('change',async e=>/);
 assert.match(script,/const incoming=await readPdf\\(file\\)/);
 assert.match(script,/await guardarOriginal\\(incoming\\.id,file\\)/);
});

test("la separación por usuario y almacén alcanza registros, operarios y PDF originales",()=>{
 assert.match(script,/const VISURA_SCOPE=\\/\\^\\[a-f0-9\\]\\{24\\}\\\\\\/\\.test/);
 assert.match(script,/const KEY='control_cargas_prueba_integrada_2_'\\+VISURA_SCOPE/);
 assert.match(script,/const OPKEY='control_cargas_operarios_prueba_2_'\\+VISURA_SCOPE/);
 assert.match(script,/const DB_NAME='control_cargas_originales_prueba_integrada_2_'\\+VISURA_SCOPE/);
});
