import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PLANOS,planoDe,planoHTML,anchoQueCabe,normalizarMatricula} from "../src/plano-palets.mjs";
const leer=ruta=>readFileSync(new URL("../"+ruta,import.meta.url));

test("solo los camiones con imagen la llevan",()=>{
 for(const m of ["","9999ZZZ",null])assert.equal(planoHTML(m),"");
 for(const m of ["4463 MGT","4528-mgc","0357MLS"])assert.match(planoHTML(m),/iveco-eurocargo-2024\.png/);
 assert.match(planoHTML("7678JSF"),/camion-7678jsf\.png/);
 assert.equal(planoDe("C4161BN"),planoDe("4863JPP"));
 assert.match(planoHTML("4863JPP"),/camion-de-8-pales-4863jpp\.png/);
 assert.equal(planoDe("9228FKG"),planoDe("5346FNP"));
 assert.equal(planoDe("4654FRW"),planoDe("5346FNP"));
 assert.match(planoHTML("2554JRM"),/camion-2554jrm\.png/);
 assert.match(planoHTML("5346FNP"),/camion-5346fnp\.png/);
 assert.match(planoHTML("9548MHK"),/citroen-jumper-l2h2-9548mhk\.png/);
 assert.match(planoHTML("6728FXK"),/mitsubishi-canter-6728fxk\.png/);
 assert.match(planoHTML("5597 LHM"),/vw-crafter-5597lhm\.png/);
});
test("cada imagen existe, con sus medidas, y se guarda para usarla sin conexión",()=>{
 const sw=leer("sw.js").toString();assert.ok(sw.includes('"./src/plano-palets.mjs"'));
 for(const p of PLANOS){const png=leer(p.imagen);assert.equal(png.readUInt32BE(16),p.ancho);assert.equal(png.readUInt32BE(20),p.alto);assert.ok(sw.includes('"'+p.imagen+'"'));}
});
test("ninguna matrícula se repite",()=>{
 const todas=PLANOS.flatMap(p=>p.matriculas);
 assert.equal(new Set(todas).size,todas.length);
 for(const m of todas){assert.equal(normalizarMatricula(m),m);assert.ok(planoDe(m));}
});
test("la imagen se ajusta al hueco y se quita si no se leería",()=>{
 assert.equal(anchoQueCabe(100,2),188);assert.equal(anchoQueCabe(181,2),160);assert.equal(anchoQueCabe(202,2),0);assert.equal(anchoQueCabe(300,2),0);
});
