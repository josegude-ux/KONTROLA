import test from "node:test";
import assert from "node:assert/strict";
import {
  fechaIsoDesde,
  payloadPublicacionPreparacion,
  hallazgosPublicacionPreparacion
} from "../src/preparacion-publicacion.mjs";

// Lectura real de LP26-23103 (solo COR_01_COR, sin bloque omitido).
const normal={
  id:"LP26-23103",warehouse:"COR_01_COR",date:"11/12/2026",weight:2266.48,refs:1,
  plate:"1234ABC",route:"",driver:"Conductor",verified:true,warnings:[],
  declaredTotal:2,actualTotal:2,mixedWarehouse:false,availableWarehouses:["COR_01_COR"],
  products:[{sku:"PRD0004185",location:"A00-P02",qty:2,unit:"CAJA",description:"KAS LIMON"}]
};

// Lectura real de LP26-23136 (mixto: COR_01_COR + bloque COR_02_NAR omitido).
const mixto={
  ...normal,id:"LP26-23136",refs:6,declaredTotal:16,actualTotal:16,mixedWarehouse:true,
  availableWarehouses:["COR_02_NAR","COR_01_COR"],omittedWarehouse:"COR_02_NAR",omittedLines:42,
  products:[{sku:"PRD0009296",location:"A02-P02",qty:1,unit:"CAJA",description:"TRINA MANZANA"}]
};

test("convierte la fecha dd/mm/aaaa a ISO", () => {
  assert.equal(fechaIsoDesde("11/12/2026"), "2026-12-11");
  assert.equal(fechaIsoDesde(""), null);
  assert.equal(fechaIsoDesde("11/12/26"), null);
});

test("carga normal: sin campos de bloque omitido", () => {
  const p = payloadPublicacionPreparacion(normal);
  assert.equal(p.codigo, "LP26-23103");
  assert.equal(p.almacen, "COR_01_COR");
  assert.equal(p.fecha, "2026-12-11");
  assert.equal(p.actual_total, "2.000");
  assert.equal(p.declared_total, "2.000");
  assert.equal(p.parser_metadata.verified, true);
  assert.equal(p.parser_metadata.mixed_warehouse, false);
  assert.equal(p.productos[0].qty, "2.000");
  assert.equal("bloque_omitido" in p, false);
  assert.equal("aviso" in p, false);
});

test("documento mixto: declara bloque omitido, líneas y aviso", () => {
  const p = payloadPublicacionPreparacion(mixto);
  assert.equal(p.parser_metadata.mixed_warehouse, true);
  assert.equal(p.bloque_omitido, "COR_02_NAR");
  assert.equal(p.lineas_omitidas, "42");
  assert.match(p.aviso, /COR_02_NAR omitido: 42 líneas/);
});

test("rechaza lecturas que no son de COR_01_COR", () => {
  assert.throws(() => payloadPublicacionPreparacion({...normal, warehouse: "COR_02_NAR"}), /solo se publica COR_01_COR/);
  assert.throws(() => payloadPublicacionPreparacion({...normal, warehouse: null}), /solo se publica COR_01_COR/);
});

test("los hallazgos del documento mixto incluyen el aviso informativo", () => {
  assert.deepEqual(hallazgosPublicacionPreparacion(normal), []);
  const h = hallazgosPublicacionPreparacion(mixto);
  assert.equal(h.length, 1);
  assert.equal(h[0].severity, "info");
  assert.match(h[0].mensaje, /42 líneas/);
});
