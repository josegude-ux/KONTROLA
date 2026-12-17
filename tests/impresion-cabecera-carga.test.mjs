import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const html=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");

test("0.3.97: el renglón repartidor/matrícula/destino no se sale del folio",()=>{
 assert.doesNotMatch(html,/top:-5mm/);
 assert.match(html,/pg\.style\.paddingTop='10mm'/);
 assert.match(html,/img\.style\.maxHeight='259mm'/);
});

test("0.3.97: «Huecos» (u otra palabra sin números) no se imprime como matrícula",()=>{
 const linea=html.split("\n").find(l=>l.startsWith("const plateOf="));
 const plateOf=new Function("return "+linea.slice("const plateOf=".length).replace(/;$/,""))();
 assert.equal(plateOf({plate:"Huecos",truck:"CRALM"}),"");
 assert.equal(plateOf({plate:"2554JRM"}),"2554JRM");
 assert.equal(plateOf({plate:"",truck:"CR4528MGC"}),"4528MGC");
});
