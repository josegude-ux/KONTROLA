import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("0.3.115: cruz para borrar en todos los buscadores de la app",()=>{
 const mod=read("src/borrar-busqueda.mjs"),app=read("src/app.mjs"),sw=read("sw.js");
 assert.ok(app.includes('import {activarBorrarBusquedas} from "./borrar-busqueda.mjs";'));
 assert.ok(app.includes("activarBorrarBusquedas(document)"));
 assert.ok(sw.includes('"./src/borrar-busqueda.mjs"'),"disponible sin conexión");
 assert.ok(mod.includes("new MutationObserver"),"también en buscadores que se vuelven a pintar");
 assert.ok(mod.includes('input.dispatchEvent(new Event("input",{bubbles:true}))'),"la pantalla se entera del borrado");
});
