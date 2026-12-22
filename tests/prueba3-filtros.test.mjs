import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizedP3Date,remoteP3Filtered,countRemoteUndated,operatingP3Route,matchesOperatingP3Route,coincideBusquedaCarga} from '../src/prueba3-filtros.mjs';
const a={codigo:'LP-A',destino:'CORUÑA',ruta:'NORTE',matricula:'1111AAA',operario_nombre:'ANA',fecha_carga:'03/12/2026'};
const b={codigo:'LP-B',destino:'FERROL',ruta:'SUR',matricula:'2222BBB',operario_nombre:'LUIS'};
const c={codigo:'LP-C',destino:'FERROL',ruta:'SUR',matricula:'2222BBB',operario_nombre:'LUIS',fecha_carga:'04/12/2026'};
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
 assert.match(h,/\['dailyDate','dailyOperator','dailyPlate','loadSearch'\]\)\$\(id\)\.value='';\$\('dailyRoute'\)\.value='CORUÑA'/);
 assert.match(h,/<option value="CORUÑA" selected>Coruña<\/option>/);
});

test('RUTA operativa: destino o camión CR/FR; sin dato, CORUÑA por defecto (nunca el texto Ruta del PDF)',()=>{
 const local=[
  {id:'CR',truck:'CR123',route:'NORTE'},
  {id:'FR',destination:'FERROL',route:'NORTE'},
  {id:'SIN',route:'FERROL',plate:'FR1234'}
 ];
 assert.equal(operatingP3Route(local[0]),'CORUÑA');
 assert.equal(operatingP3Route(local[1]),'FERROL');
 assert.equal(operatingP3Route(local[2]),'CORUÑA');
 assert.equal(matchesOperatingP3Route(local[2],'SIN_ASIGNAR'),false);
 assert.equal(matchesOperatingP3Route(local[2],'FERROL'),false);
 assert.equal(matchesOperatingP3Route(local[0],'CORUÑA'),true);
 assert.equal(matchesOperatingP3Route({destination:'Coruna'},'CORUÑA'),true);
});
test('remotas sin destino acreditado van a CORUÑA, nunca por ruta textual o matrícula',()=>{
 const remote=[
  {codigo:'A',destino:'FERROL',ruta:'NORTE'},
  {codigo:'B',destination:'CORUÑA',ruta:'SUR'},
  {codigo:'C',ruta:'FERROL',matricula:'FR2222'}
 ];
 assert.deepEqual(remoteP3Filtered(remote,{route:'FERROL'}).map(x=>x.codigo),['A']);
 assert.deepEqual(remoteP3Filtered(remote,{route:'CORUÑA'}).map(x=>x.codigo),['B','C']);
 assert.deepEqual(remoteP3Filtered(remote,{route:'SIN_ASIGNAR'}).map(x=>x.codigo),[]);
 const before=JSON.stringify(remote);remoteP3Filtered(remote,{route:'FERROL'});
 assert.equal(JSON.stringify(remote),before);
});
test('«Buscar carga» encuentra también por las observaciones, sin distinguir mayúsculas ni tildes',()=>{
 const cargas=[
  {id:'LP26-90001',destination:'CORUÑA',route:'NORTE',plate:'1111AAA',observations:'CENTRO 5+PUERTO+MALA VIDA'},
  {codigo:'LP26-90002',destino:'CORUÑA',ruta:'SUR',matricula:'2222BBB',observaciones:'ÁTICA*'},
  {id:'LP26-90003',destination:'FERROL',route:'NORTE',plate:'3333CCC'}
 ];
 const buscar=t=>cargas.filter(r=>coincideBusquedaCarga(r,t)).map(r=>r.id||r.codigo);
 assert.deepEqual(buscar('puerto'),['LP26-90001']);
 assert.deepEqual(buscar(' atica '),['LP26-90002']);
 assert.deepEqual(buscar('90003'),['LP26-90003']);
 assert.deepEqual(buscar('coruna'),['LP26-90001','LP26-90002']);
 assert.deepEqual(buscar('norte'),['LP26-90001','LP26-90003']);
 assert.deepEqual(buscar('2222b'),['LP26-90002']);
 assert.deepEqual(buscar('no existe'),[]);
 assert.equal(buscar('').length,3);
});
