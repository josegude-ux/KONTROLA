// NUEVO contrato LAB: warehouse es alias técnico EXPLÍCITO de sourceWarehouse.
// FERROL es destino de REPARTO. COR_02_FER NO es almacén, NO se convierte automáticamente.
// Ningún caso LAB acredita preparación desde COR2 ni aporta datos empresariales.
export const loads=Object.freeze([
 {warehouse:'COR_01_COR',sourceWarehouse:'COR_01_COR',deliveryDestination:'CORUNA',sourceFileName:'C19711.pdf',loadId:'LAB-COR-001',fechaCarga:'2026-12-01',fechaRecepcionAcreditada:null,originalEvidence:{kind:'LAB_SYNTHETIC_SHEET',documentId:'HOJA-LAB-COR-001'},originalLines:[{lineId:'1',sku:'LAB-VINO-01',quantity:'12',unit:'CAJA'},{lineId:'2',sku:'LAB-AGUA-02',quantity:'6',unit:'UD'}]},
 {warehouse:'COR_01_COR',sourceWarehouse:'COR_01_COR',deliveryDestination:'FERROL',sourceFileName:'F19711.pdf',loadId:'LAB-FER-002',fechaCarga:'2026-12-01',fechaRecepcionAcreditada:null,originalEvidence:{kind:'LAB_SYNTHETIC_SHEET',documentId:'HOJA-LAB-FER-002'},originalLines:[{lineId:'1',sku:'LAB-CERVEZA-03',quantity:'5',unit:'PALET'}]},
 {warehouse:'COR_01_COR',sourceWarehouse:'COR_01_COR',deliveryDestination:'FERROL',mixedGroupId:'LAB-MIX-003',sourceFileName:'F19712.pdf',loadId:'LAB-MIX-003',fechaCarga:'2026-12-01',fechaRecepcionAcreditada:null,originalEvidence:{kind:'LAB_SYNTHETIC_SHEET',documentId:'HOJA-LAB-MIX-COR1'},originalLines:[{lineId:'1',sku:'LAB-AGUA-01',quantity:'4',unit:'UD'}]},
 {warehouse:'COR_02_NAR',sourceWarehouse:'COR_02_NAR',deliveryDestination:'FERROL',mixedGroupId:'LAB-MIX-003',sourceFileName:'F19712.pdf',loadId:'LAB-MIX-003',fechaCarga:'2026-12-01',fechaRecepcionAcreditada:null,originalEvidence:{kind:'LAB_SYNTHETIC_SHEET',documentId:'HOJA-LAB-MIX-NAR'},originalLines:[{lineId:'1',sku:'LAB-LECHE-02',quantity:'9',unit:'UD'}]}
]);
export const actors=Object.freeze({
 'recepcion-cor':{active:true,warehouses:['COR_01_COR'],deliveryDestinations:['CORUNA'],permissions:['RETURN_READ','RETURN_OPEN','RETURN_INCIDENT_ADD','RETURN_CLOSE']},
 'recepcion-fer':{active:true,warehouses:['COR_01_COR'],deliveryDestinations:['FERROL'],permissions:['RETURN_READ','RETURN_OPEN','RETURN_INCIDENT_ADD','RETURN_CLOSE']},
 'recepcion-nar':{active:true,warehouses:['COR_02_NAR'],deliveryDestinations:['FERROL'],permissions:['RETURN_READ','RETURN_OPEN','RETURN_INCIDENT_ADD','RETURN_CLOSE']},
 'administracion':{active:true,warehouses:['COR_01_COR','COR_02_NAR'],deliveryDestinations:['CORUNA','FERROL'],permissions:['RETURN_READ','RETURN_AUDIT','RETURN_ADMIN_RESOLVE']},
 'consulta':{active:true,warehouses:['COR_01_COR'],deliveryDestinations:['CORUNA'],permissions:['RETURN_READ']}
});
