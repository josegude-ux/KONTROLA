import test from "node:test";
import assert from "node:assert/strict";
import {nombreCorto,nombresCarga} from "../src/nombre-corto.mjs";
import {articuloCoincide} from "../src/control-cargas-checklist-ui.mjs";
test("Nombre corto: ejemplo de Jose y demás envases",()=>{
 for(const [largo,corto] of [
  ["KAS LIMON VIDRIO RET 20CL CAJA 24U","KAS LIMON RETORNABLE 20CL"],
  ["MAHOU 0,0 TOSTADA VIDRIO NR 33CL CAJA 24U","MAHOU 0,0 TOSTADA NR 33CL 24U"],
  ["LEFFE BRUNE BARRIL RET 30L 1U","LEFFE BRUNE BARRIL 30L"],
  ["PEPSI MAX BIB 10L 1U","PEPSI MAX BIB 10L"],
  ["AGUA MONDARIZ PET 1,5L 1X6 PACK 6U","AGUA MONDARIZ PET 1,5L 6U"],
  ["AGUA MONDARIZ PET 1,5L 1X12 PACK 12U","AGUA MONDARIZ PET 1,5L 12U"],
  ["SCHWEPPES TONICA VIDRIO NR 20CL 4X6 PACK 24U","SCHWEPPES TONICA NR 20CL 4X6"],
  ["SCHWEPPES TONICA VIDRIO NR 20CL CAJA 24U","SCHWEPPES TONICA NR 20CL 24U"],
 ])assert.equal(nombreCorto(largo),corto);
});
test("Vino, destilados y nombres sin patrón no cambian",()=>{
 for(const d of ["RAMON BILBAO CRIANZA TINTO 75CL CAJA 6U","RAMON BILBAO CRIANZA TINTO 75CL CAJA 12U","RON BACARDI BLANCA 70CL CAJA 1U **?**","ENVASES MAHOU CAJA RET 33CL 24U",""])assert.equal(nombreCorto(d),d);
 assert.equal(nombreCorto(undefined),"");
});
test("La marca **?** del ERP nunca se oculta",()=>{
 assert.equal(nombreCorto("SCHWEPPES POMELO VIDRIO RET 20CL **?** CAJA 28U"),"SCHWEPPES POMELO RETORNABLE 20CL **?**");
});
test("Dos artículos que quedarían iguales en la carga conservan el nombre completo",()=>{
 const a={sku:"1",description:"X VIDRIO RET 20CL CAJA 24U"},b={sku:"2",description:"X VIDRIO RET 20CL CAJA 28U **?**"},c={sku:"3",description:"Y VIDRIO RET 20CL CAJA 24U"};
 assert.deepEqual(nombresCarga([a,b,c,a]),[a.description,b.description,"Y RETORNABLE 20CL",a.description]);
 assert.deepEqual(nombresCarga([a,a]),["X RETORNABLE 20CL","X RETORNABLE 20CL"]);
});
test("El buscador encuentra por nombre completo, nombre corto y código",()=>{
 const p={sku:"PRD0004185",description:"KAS LIMON VIDRIO RET 20CL CAJA 24U",location:"A00-P01"};
 for(const t of ["vidrio ret","caja 24u","retornable","kas retornable 20","prd0004185","a00"])assert.ok(articuloCoincide(p,t),t);
 assert.ok(!articuloCoincide(p,"naranja"));
});
