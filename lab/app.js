const $=id=>document.getElementById(id);
let selected=null,report=null;
const ctx=()=>({actorId:$('actor').value,warehouse:$('warehouse').value,loadId:$('load').value});
const req=async(url,options={})=>{const r=await fetch(url,options),raw=await r.text();let out;try{out=JSON.parse(raw)}catch{out=raw}if(!r.ok)throw Error(out?.error||`HTTP ${r.status}`);return out};
const query=(route,fields)=>`${route}?${new URLSearchParams(fields).toString()}`;
const setText=(id,text)=>{$(id).textContent=String(text)};
function explain(e){setText('status','LAB: '+String(e.message||e).slice(0,220))}
const line=(text,into)=>{const p=document.createElement('p');p.className='entry';p.textContent=text;$(into).appendChild(p)};
async function loadReport(){
 const {actorId,warehouse}=ctx();report=await req(query('/api/report',{actorId,warehouse}));
 const old=$('load').value;$('load').replaceChildren();
 for(const row of report.rows){const op=document.createElement('option');op.value=row.carga;op.textContent=`${row.carga} · Destino ${row.deliveryDestination} · ${row.cierre}`;$('load').append(op)}
 if(report.rows.some(x=>x.carga===old))$('load').value=old;
 $('summary').replaceChildren();
 for(const [name,value] of [['Cargas ficticias',report.totals.total],['Cerradas',report.totals.cerradas],['Incidencias pendientes',report.totals.adminPending],['Resoluciones',report.totals.adminResolved]]){
  const box=document.createElement('div');box.className='fact';const b=document.createElement('b');b.textContent=value;box.append(b,document.createTextNode(name));$('summary').append(box);
 }
 await loadCase();
}
async function loadCase(){
 const c=ctx();if(!c.loadId)return;
 selected=await req(query('/api/case',c));
 setText('original','Origen '+selected.load.sourceWarehouse+' → destino '+selected.load.deliveryDestination+' · Documento original FICTICIO: '+selected.load.originalEvidence.documentId+' · '+selected.load.originalLines.map(x=>`${x.lineId}: ${x.sku} (${x.quantity} ${x.unit})`).join(' / '));
 setText('physicalStatus',`Estado físico: ${selected.record?.status||'SIN ABRIR'} · Pendientes administrativos: ${selected.pendingAdministrative}`);
 $('line').replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent='Artículo no previsto / sin línea';$('line').append(blank);
 for(const l of selected.load.originalLines){const op=document.createElement('option');op.value=l.lineId;op.textContent=`${l.lineId} · ${l.sku}`;$('line').append(op)}
 $('incidences').replaceChildren();$('incidentId').replaceChildren();$('resolutions').replaceChildren();
 for(const i of selected.record?.incidents||[]){
  const resolved=selected.resolutions.find(r=>r.incidentId===i.incidentId);
  line(`${i.kind} · ${i.expected?.sku||'Sin previsto'} → ${i.actual?.sku||'Sin referencia'} · ${resolved?.decision||'PENDIENTE ADM'}`,'incidences');
  if(!resolved){const op=document.createElement('option');op.value=i.incidentId;op.textContent=i.incidentId+' · '+i.kind;$('incidentId').append(op)}
 }
 for(const r of selected.resolutions)line(`${r.decision} · ${r.incidentId} · ${r.actorId} · ${r.note}`,'resolutions');
 $('open').disabled=!!selected.record;
 $('incidence').querySelector('button').disabled=selected.record?.status!=='DRAFT';
 $('closeWith').disabled=selected.record?.status!=='DRAFT'||!selected.record.incidents.length;
 $('closeNone').disabled=selected.record?.status!=='DRAFT'||!!selected.record.incidents.length;
 $('resolution').querySelector('button').disabled=selected.record?.status!=='CLOSED_OPERATIONAL'||!$('incidentId').value;
}
async function action(kind,more={}){
 const c=ctx();if(!selected?.load||selected.load.warehouse!==c.warehouse||selected.load.loadId!==c.loadId)throw Error('Selecciona una carga del origen correcto');
 const command={kind,...c,sourceWarehouse:c.warehouse,deliveryDestination:selected.load.deliveryDestination,actionId:crypto.randomUUID(),...more};
 await req('/api/command',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});
 await loadReport();setText('status',`LAB: ${kind} registrado. NO MODIFICA STOCK`);
}
function on(id,fn){$(id).addEventListener('click',()=>Promise.resolve(fn()).catch(explain))}
on('refresh',loadReport);$('actor').addEventListener('change',()=>loadReport().catch(explain));$('warehouse').addEventListener('change',()=>loadReport().catch(explain));$('load').addEventListener('change',()=>loadCase().catch(explain));
on('open',()=>action('OPEN'));on('closeWith',()=>action('CLOSE'));on('closeNone',()=>action('CLOSE',{noIncidentsConfirmed:true}));
$('incidence').addEventListener('submit',e=>{e.preventDefault();const issue={kind:$('kind').value,originalLineId:$('line').value||null,reportedActualSku:$('sku').value||null,reportedActualQuantity:$('quantity').value||null,reportedActualUnit:$('unit').value||null,note:$('note').value};action('INCIDENT',{incident:issue}).catch(explain)});
$('resolution').addEventListener('submit',e=>{e.preventDefault();action('ADMIN_RESOLVE',{incidentId:$('incidentId').value,decision:$('decision').value,note:$('reason').value}).catch(explain)});
const exportFile=(route)=>{const data=ctx();window.location.assign(query(route,data))};on('downloadCsv',()=>exportFile('/api/csv'));on('downloadEvidence',()=>exportFile('/api/evidence'));
loadReport().catch(explain);
