import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {CLAVE_PRIMER_ACCESO,claveParaEntrar,necesitaClaveNueva,validarClaveNueva} from "../src/primer-acceso.mjs";

test("contraseña en blanco usa la clave de primer acceso",()=>{
  assert.equal(claveParaEntrar(""),CLAVE_PRIMER_ACCESO);
  assert.equal(claveParaEntrar("mia123"),"mia123");
});
test("solo obliga a cambiar si la cuenta lleva la marca",()=>{
  assert.equal(necesitaClaveNueva({user_metadata:{debe_cambiar_clave:true}}),true);
  assert.equal(necesitaClaveNueva({user_metadata:{debe_cambiar_clave:false}}),false);
  assert.equal(necesitaClaveNueva({user_metadata:{}}),false);
  assert.equal(necesitaClaveNueva(null),false);
});
test("valida la contraseña nueva",()=>{
  assert.match(validarClaveNueva("123",""),/al menos 6/);
  assert.match(validarClaveNueva("abcdef","abcdeg"),/no coinciden/);
  assert.match(validarClaveNueva(CLAVE_PRIMER_ACCESO,CLAVE_PRIMER_ACCESO),/distinta/);
  assert.equal(validarClaveNueva("abcdef","abcdef"),"");
});
test("la pantalla de acceso permite entrar sin contraseña y tiene el formulario de clave nueva",()=>{
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  assert.ok(!/id="loginPassword"[^>]*required/.test(html));
  assert.ok(html.includes('id="newPasswordForm" hidden'));
  const app=readFileSync(new URL("../src/app.mjs",import.meta.url),"utf8");
  assert.ok(app.includes("necesitaClaveNueva(authUser)"));
  assert.ok(app.includes("debe_cambiar_clave:false"));
  assert.ok(readFileSync(new URL("../sw.js",import.meta.url),"utf8").includes("./src/primer-acceso.mjs"));
});
