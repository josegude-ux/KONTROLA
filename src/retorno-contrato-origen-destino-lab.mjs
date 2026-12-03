/** R1/L7 — contrato de dos ejes SOLO para fixtures LAB, sin inferir equivalencias.
 * COR_02_NAR: identificador técnico de almacén reconocido por KONTROLA.
 * FERROL: destino de reparto; NO equivale a COR_02_NAR ni a COR_02_FER.
 * Una F de nombre de PDF describe destino, NUNCA habilita preparar COR2.
 */
export const ORIGENES_TECNICOS=Object.freeze(['COR_01_COR','COR_02_NAR']);
export const DESTINOS_REPARTO=Object.freeze(['CORUNA','FERROL']);
const fail=s=>{throw Error(s)};
export function validarContratoOrigenDestinoLab(f){
 if(!f || typeof f!=='object')fail('Contrato de origen y destino requerido');
 if(!ORIGENES_TECNICOS.includes(f.sourceWarehouse))fail('Almacén de origen técnico no acreditado; COR_02_FER no es código válido');
 if(f.warehouse!==f.sourceWarehouse)fail('warehouse heredado debe coincidir EXACTAMENTE con sourceWarehouse, sin conversión');
 if(!DESTINOS_REPARTO.includes(f.deliveryDestination))fail('Destino de reparto explícito requerido');
 if(f.preparationAuthorized===true)fail('Contrato de retorno no autoriza preparar mercancía');
 if(f.sourceFileName){
   if(!/^[CF]\d{4,6}\.pdf$/i.test(f.sourceFileName))fail('Nombre sintético C/F inválido');
   if(f.sourceFileName[0].toUpperCase()==='F'&&f.deliveryDestination!=='FERROL')
     fail('Prefijo F y destino de reparto contradictorios');
 }
 if(f.mixedGroupId!=null&&(!/^LAB-MIX-[A-Z0-9-]+$/.test(f.mixedGroupId)))fail('Grupo mixto LAB inválido');
 return Object.freeze({sourceWarehouse:f.sourceWarehouse,deliveryDestination:f.deliveryDestination,
  mixedGroupId:f.mixedGroupId||null,preparationAuthorized:false});
}
export function validarPermisoDestinoLab(actor,destination){
 if(!Array.isArray(actor?.deliveryDestinations)||!actor.deliveryDestinations.includes(destination))
  fail('Destino de reparto no autorizado');
}
export function validarGrupoMixtoLab(fixtures){
 const groups=new Map();
 for(const f of fixtures){
  const c=validarContratoOrigenDestinoLab(f);
  if(!c.mixedGroupId)continue;
  const key=c.mixedGroupId+'|'+f.loadId;
  const prev=groups.get(key)||{destination:c.deliveryDestination,sources:new Set()};
  if(prev.destination!==c.deliveryDestination||prev.sources.has(c.sourceWarehouse))fail('Grupo mixto con destinos incoherentes u origen duplicado');
  prev.sources.add(c.sourceWarehouse);groups.set(key,prev);
 }
 for(const [key,g] of groups)if(g.sources.size<2)fail('Grupo mixto incompleto: '+key);
 return true;
}
