import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../sql-no-ejecutar/VISURA_15_16_RETORNO_R1L7_RLS_PROPUESTA_NO_EJECUTAR.sql',import.meta.url),'utf8');
const api=readFileSync(new URL('../lab/servidor-retorno-lab.mjs',import.meta.url),'utf8');
const domain=readFileSync(new URL('../src/retorno-multiusuario-lab.mjs',import.meta.url),'utf8');
test('18 SQL restringido a schema nuevo y RLS obligatorio en 5 tablas',()=>{
 assert.match(sql,/CREATE SCHEMA visura_retorno_lab/);
 for(const table of ['membership','return_cases','return_incidents','administrative_resolutions','events']){
  assert.ok(sql.includes('ALTER TABLE visura_retorno_lab.'+table+' ENABLE ROW LEVEL SECURITY'));
  assert.ok(sql.includes('ALTER TABLE visura_retorno_lab.'+table+' FORCE ROW LEVEL SECURITY'));
 }
 assert.doesNotMatch(sql,/ALTER TABLE public\./i);
});
test('19 permisos cerrados por defecto y ninguna RPC operativa',()=>{
 assert.match(sql,/REVOKE ALL ON ALL TABLES IN SCHEMA visura_retorno_lab/);
 assert.doesNotMatch(sql,/GRANT\s+(?:INSERT|UPDATE|DELETE|ALL)\b/i);
 assert.doesNotMatch(sql,/CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION/i);
 assert.doesNotMatch(sql,/\bUPDATE\s+(?:public|kontrola)_/i);
});
test('20 RLS aislamiento almacén y identidad administrada por auth.uid',()=>{
 assert.match(sql,/auth\.uid\(\)/);
 for(const table of ['return_cases','return_incidents','administrative_resolutions','events'])assert.match(sql,new RegExp('m\\.warehouse='+table+'\\.warehouse'));
 assert.match(sql,/c\.physically_closed_by IS DISTINCT FROM auth\.uid\(\)/);
 assert.match(sql,/c\.physical_state='CLOSED_OPERATIONAL'/);
});
test('21 servidor web sólo local, identidad sintética y sin enlaces externos',()=>{
 assert.match(api,/sever\.listen\(port,'127\.0\.0\.1'/);
 assert.match(api,/VISURA_RETORNO_LAB_ALLOW/);
 assert.match(api,/req\.headers\.origin/);
 assert.doesNotMatch(api,/from\s+['"].*(?:supabase|business-central)|SERVICE_ROLE|fetch\('https?:\/\//i);
});
test('22 coordinador reutiliza L4, L5 y L6 sin mezclar verificación pre-salida',()=>{
 for(const name of ['cierre-recepcion-lab-service','cierre-recepcion-informe-lab','cierre-recepcion-expediente-lab'])assert.ok(domain.includes(name));
 assert.match(domain,/scope:'AFTER_RETURN_ONLY'/);
 assert.doesNotMatch(domain,/stock\s*=|UPDATE\s+kontrola|rpc\(/i);
});
