import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizedP3Date,remoteP3Filtered,countRemoteUndated} from '../src/prueba3-filtros.mjs';
const a={codigo:'LP-A',ruta:'CORUÑA',matricula:'1111AAA',operario_nombre:'ANA',fecha_carga:'03/12/2026'};
const b={codigo:'LP-B',ruta:'FERROL',matricula:'2222BBB',operario_nombre:'LUIS'};
const c={codigo:'LP-C',ruta:'FERROL',matricula:'2222BBB',operario_nombre:'LUIS',fecha_carga:'04/12/2026'};
test('copias remotas sin fecha no aparecen al filtrar jornada, pero sí en histórico',()=>{
 assert.deepEqual(remoteP3Filtered([a,b,c],{day:'2026-12-03'}).map(x=>x.codigo),['LP-A']);
 assert.equal(remoteP3Filtered([a,b,c],{day:'2026-12-05'}).length,0);
 assert.equal(remoteP3Filtered([a,b,c],{}).length,3);
 assert.equal(countRemoteUndated([a,b,c]),1);
});
test('filtrar remotas por operario, ruta y matrícula usa alias del servidor',()=>{
 assert.deepEqual(remoteP3Filtered([a,b,c],{operator:'ANA'}).map(x=>x.codigo),['LP-A']);
 assert.deepEqual(remoteP3Filtered([a,b,c],{route:'FERROL',plate:'2222BBB'}).map(x=>x.codigo),['LP-B','LP-C']);
 assert.deepEqual(remoteP3Filtered([a,b,c],{route:'FERROL',operator:'ANA'}),[]);
});
test('no inferir fecha de carga desde inicio de cronómetro ni alterar datos',()=>{
 const original=JSON.stringify([a,b,c]);
 assert.equal(normalizedP3Date('2026-12-03T08:00:00Z'),'');
 remoteP3Filtered([a,b,c],{day:'2026-12-03'})[0].route='CAMBIADO';
 assert.equal(JSON.stringify([a,b,c]),original);
});
test('integración UI P3: remotas filtradas y acceso directo para Safari',()=>{
 const h=readFileSync(new URL('../control-cargas-prueba3.html',import.meta.url),'utf8');
 const app=readFileSync(new URL('../src/app.mjs',import.meta.url),'utf8');
 const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
 assert.match(h,/remoteP3Filtered\(remoteAll,activeDailyFilters\(\)\)/);
 assert.match(h,/p3FilteredCount/);
 assert.match(h,/p3UndatedNotice/);
 assert.match(h,/p3BackToVisura/);
 assert.match(app,/iPhone\|iPad\|iPod/);
 assert.match(app,/window.location.assign\(standalone.href\)/);
 assert.match(sw,/prueba3-filtros.mjs/);
 assert.match(h,/filter\(matchesState\)\.filter\(matchesLoadSearch\)/);
 assert.match(h,/\['dailyDate','dailyOperator','dailyRoute','dailyPlate','loadSearch'\]/);
});

import {p3Destination,p3PdfDestination,P3_ROUTE_OPTIONS,P3_UNKNOWN_ROUTE} from '../src/prueba3-filtros.mjs';
test('destino operativo: prioridad asignada, origen irrelevante y conflicto sin inferencia',()=>{
 assert.deepEqual(P3_ROUTE_OPTIONS,['CORUÑA','FERROL',P3_UNKNOWN_ROUTE]);
 assert.equal(p3Destination({destination:'Ferrol',warehouse:'COR_01_COR',truck:'CR123'}),'FERROL');
 assert.equal(p3Destination({destination:'',destinationManual:true,truck:'CR123'}),P3_UNKNOWN_ROUTE);
 assert.equal(p3Destination({almacen:'COR_02_NAR'}),P3_UNKNOWN_ROUTE);
 assert.equal(p3Destination({id:'LP26-19711',source:'F19711.pdf',warehouse:'COR_01_COR'}),'FERROL');
 assert.equal(p3Destination({id:'LP26-19711',source:'C19711.pdf',truck:'FR123'}),P3_UNKNOWN_ROUTE);
 assert.equal(p3Destination({id:'LP26-19711',source:'F12345.pdf'}),P3_UNKNOWN_ROUTE);
 assert.equal(p3Destination({ruta:'A Coruña'}),'CORUÑA');
 assert.equal(p3Destination({ruta:'NORTE'}),P3_UNKNOWN_ROUTE);
});
test('PDF: cabecera acreditada, LP correcto, sin inferir por mercancía o almacén',()=>{
 const row={id:'LP26-19711'};
 assert.equal(p3PdfDestination('LP26-19711 Camión: FR123 Almacén: COR_01_COR',row),'FERROL');
 assert.equal(p3PdfDestination('LP26-19711 Destino: Coruña Almacén: COR_02_NAR',row),'CORUÑA');
 assert.equal(p3PdfDestination('LP26-12345 Camión: FR123',row),'');
 assert.equal(p3PdfDestination('LP26-19711 Queso Ferrol Almacén: COR_02_NAR',row),'');
 assert.equal(p3PdfDestination('LP26-19711 Camión: FR123 Camión: CR123',row),P3_UNKNOWN_ROUTE);
});
test('remotas con origen común y destino desconocido no se asignan por almacén',()=>{
 const rows=[{codigo:'1',ruta:'FERROL',almacen:'COR_01_COR'},{codigo:'2',ruta:'',almacen:'COR_01_COR'}];
 assert.deepEqual(remoteP3Filtered(rows,{route:'FERROL'}).map(x=>x.codigo),['1']);
 assert.deepEqual(remoteP3Filtered(rows,{route:P3_UNKNOWN_ROUTE}).map(x=>x.codigo),['2']);
});
