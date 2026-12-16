import test from "node:test";
import assert from "node:assert/strict";
import {apodoRepartidor,apodosEquipo} from "../src/apodos-repartidores.mjs";
test("apodos de las hojas de frío",()=>{
 assert.equal(apodoRepartidor("Ariel Sebastián Pose Petrella"),"ARIEL");
 assert.equal(apodoRepartidor("ARIEL SEBASTIAN POSE PETRELLA"),"ARIEL");
 assert.equal(apodoRepartidor("DC2 Leonardo Germán Gisca Fernández"),"LEO");
 assert.equal(apodoRepartidor("DC2 LEONARDO GERMAN GISTRA FERNANDEZ"),"LEO");
 assert.equal(apodoRepartidor("DC2 LEONARDO GERMAN DIJKSTRA FERNANDEZ"),"LEO");
 assert.equal(apodoRepartidor("JAYRO MANSO CAMPILLO"),"JAYRO");
 assert.equal(apodoRepartidor("Jairo Manso Campillo"),"JAYRO");
 assert.equal(apodoRepartidor("JORGE DOPICO MEDIN"),"JORGE");
 assert.equal(apodoRepartidor("JORGE DO PICO MEDIN"),"JORGE");
 assert.equal(apodoRepartidor("FC126 MANUEL SANCHEZ AGILDA"),"MANOLIÑO");
 assert.equal(apodoRepartidor("José Manuel Pastoriza Ponte"),"PONTE");
 assert.equal(apodoRepartidor("Jaime Rojo Martínez"),"JAIME ROJO");
 assert.equal(apodoRepartidor("RAUL FERNANDEZ BARBEITO"),"RAÚL");
 assert.equal(apodoRepartidor("JOSE FABIAN MUÑOZ MIGUEZ"),"FABIÁN");
 assert.equal(apodoRepartidor("JOSE ANTONIO RICO SUAREZ"),"RICO");
 assert.equal(apodoRepartidor("JOSE ANTONIO RICO SUARES"),"RICO");
 assert.equal(apodoRepartidor("Pedro Desconocido Pérez"),"PEDRO DESCONOCIDO PÉREZ");
 assert.equal(apodoRepartidor("JOSE LUIS ALFAYA CABO"),"JOSE LUIS ALFAYA CABO");
 assert.equal(apodoRepartidor("José"),"JOSÉ");
 assert.equal(apodoRepartidor(""),"");
});
import {readFileSync} from "node:fs";
test("las hojas de frío usan el apodo",()=>{
 const s=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
 assert.ok(s.includes('import {apodoRepartidor,apodosEquipo} from "./src/apodos-repartidores.mjs";'));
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
 assert.equal(corto,"JAYRO / RAÚL");
});
test("PONTE con apellido Ponte delante, SANTI y equipos",()=>{
 assert.equal(apodoRepartidor("DC3 JOSE MANUEL PONTE PASTORIZA"),"PONTE");
 assert.equal(apodoRepartidor("SANTIAGO JOSE OTERO LOPEZ"),"SANTI");
 assert.equal(apodosEquipo("ARIEL SEBASTIAN POSE PETRELLA; JAYRO MANSO CAMPILLO"),"ARIEL / JAYRO");
 assert.equal(apodosEquipo(""),"");
 const s=readFileSync(new URL("../control-cargas-prueba3.html",import.meta.url),"utf8");
 for(const t of ["html(apodosEquipo(r.driver)||'Repartidor pendiente')","$('detailDriver').textContent=apodosEquipo(chosen.driver)","['Repartidor',apodosEquipo(r.driver)||'Sin dato']"])assert.ok(s.includes(t),t);
});
