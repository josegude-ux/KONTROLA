import test from "node:test";
import assert from "node:assert/strict";
import {apodoRepartidor} from "../src/apodos-repartidores.mjs";
test("apodos de las hojas de frío",()=>{
 assert.equal(apodoRepartidor("Ariel Sebastián Pose Petrella"),"Ariel");
 assert.equal(apodoRepartidor("ARIEL SEBASTIAN POSE PETRELLA"),"Ariel");
 assert.equal(apodoRepartidor("DC2 Leonardo Germán Gisca Fernández"),"Leo");
 assert.equal(apodoRepartidor("FC126 MANUEL SANCHEZ AGILDA"),"Manoliño");
 assert.equal(apodoRepartidor("José Manuel Pastoriza Ponte"),"Ponte");
 assert.equal(apodoRepartidor("Jaime Rojo Martínez"),"Jaime Rojo");
 assert.equal(apodoRepartidor("JORGE DO PICO MEDIN"),"Jorge");
 assert.equal(apodoRepartidor("Pedro Desconocido Pérez"),"Pedro Desconocido Pérez");
 assert.equal(apodoRepartidor("José"),"José");
 assert.equal(apodoRepartidor(""),"");
});
import {readFileSync} from "node:fs";
test("las hojas de frío usan el apodo",()=>{
 const s=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
 assert.ok(s.includes('import {apodoRepartidor} from "./src/apodos-repartidores.mjs";'));
 assert.ok(s.includes("const driver=apodoRepartidor(driverOf(r))"));
 assert.ok(s.includes("esc(apodoRepartidor(p.load.driver"));
 assert.ok(readFileSync(new URL("../sw.js",import.meta.url),"utf8").includes('"./src/apodos-repartidores.mjs"'));
});
test("la hoja de repartos usa el apodo en repartidor y acompañante",async()=>{
 const {renderHojaRepartoUnica}=await import("../src/prueba3-reparto-unico.mjs");
 const s=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
 assert.ok(s.includes("driverOf:driverCorto,companionOf:companionCorto"));
 const companion="Jairo Manso Campillo / RAUL FERNANDEZ BARBEITO";
 const corto=companion.split(' / ').map(apodoRepartidor).join(' / ');
 assert.equal(corto,"Jairo / Raúl");
});
