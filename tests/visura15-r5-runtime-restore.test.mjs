import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const html=readFileSync(new URL("../lab/visura-prepara-impresion-r5.html",import.meta.url),"utf8");
const start=html.indexOf('<script type="module">');
const end=html.indexOf("</script>",start);
const script=start>=0&&end>start?html.slice(start+'<script type="module">'.length,end):"";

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
 assert.ok(script.includes("import('../vendor/pdf.min.mjs')"));
 assert.ok(!script.includes("cdnjs.cloudflare.com/ajax/libs/pdf.js"));
});

test("la separación por usuario y almacén alcanza registros, operarios y PDF originales",()=>{
 assert.ok(script.includes("const VISURA_SCOPE=/^[a-f0-9]{24}$/.test"));
 assert.ok(script.includes("const KEY='control_cargas_prueba_integrada_2_'+VISURA_SCOPE;"));
 assert.ok(script.includes("const OPKEY='control_cargas_operarios_prueba_2_'+VISURA_SCOPE;"));
 assert.ok(script.includes("const DB_NAME='control_cargas_originales_prueba_integrada_2_'+VISURA_SCOPE"));
});

test("cada carga permite revisar destino y guardar observación independiente",()=>{
 assert.ok(!html.includes("Revisar destinos Coruña / Ferrol</summary>"));
 assert.ok(html.includes('data-action="destination"'));
 assert.ok(html.includes('data-destination-id='));
 assert.ok(html.includes('data-observation-id='));
 assert.ok(html.includes("destinationObservation"));
 assert.ok(html.includes("maxlength=\"160\""));
 assert.ok(script.includes("destinationEditorId"));
 assert.ok(script.includes("persist()"));
});

test("el PDF imprime matrícula, observación y destino en ese orden y una sola línea",()=>{
 const row=script.slice(script.indexOf("function buildReport"),script.indexOf("let reportId"));
 assert.ok(row.includes("MATRÍCULA"));
 assert.ok(row.includes("OBSERVACIÓN"));
 assert.ok(row.includes("DESTINO"));
 assert.ok(row.indexOf("MATRÍCULA")<row.indexOf("OBSERVACIÓN"));
 assert.ok(row.indexOf("OBSERVACIÓN")<row.indexOf("DESTINO"));
 assert.ok(row.includes("r.destinationObservation"));
 assert.ok(row.includes("r.destination||'SIN ASIGNAR'"));
 const css=html.slice(html.indexOf(".report-paper .report-logistics{"),html.indexOf(".report-paper .report-facts small"));
 assert.match(css,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
});


test("el botón Volver global reconoce el panel R5 y usa su retorno a Preparación",()=>{
 const app=readFileSync(new URL("../src/app.mjs",import.meta.url),"utf8");
 const handler=app.slice(app.indexOf('$("globalBack").addEventListener("click"'),app.indexOf("\nfunction stopPreparationClock"));
 assert.match(handler,/preparacionR5View\s*:\s*"backFromPreparacionR5"/);
 assert.match(app,/\$\("backFromPreparacionR5"\)\.addEventListener\("click",\(\)=>switchView\("preparacionMenuView"\)\)/);
});


test("R5 inicializa el ámbito VISURA antes de construir el almacén IndexedDB",()=>{
 const scopeDeclaration=html.indexOf("const VISURA_SCOPE_RAW=");
 const dbDeclaration=html.indexOf("const DB_NAME='control_cargas_originales_prueba_integrada_2_'+VISURA_SCOPE");
 assert.ok(scopeDeclaration>=0&&dbDeclaration>=0);
 assert.ok(scopeDeclaration<dbDeclaration,"VISURA_SCOPE no puede leerse antes de inicializarse (TDZ)");
});
