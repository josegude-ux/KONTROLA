/* 415: five views, no host/router/transport or duplicate arithmetic.
 * Host injects context, authorize, ports; unmount synchronously clears all state.
 */
const icons={
  refresh:"M20 11a8 8 0 1 0-2 6 M20 4v7h-7",
  file:"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6",
  clock:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 6v6l4 2",
  info:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 11v5 M12 8h.01",
  arrow:"M5 12h14 M12 5l7 7-7 7"
};
const labels={
  OPEN:"Abierto",PRELIMINARY:"Preliminar · no enviado",APPROVED:"Aprobado · no enviado",
  AWAITING_CONFIRMATION:"Envío simulado incierto",SENT:"Enviado simulado",
  STALE_PREPARATION:"Preparación desactualizada",
  REVIEW:"Pendiente de acreditar",ACCREDITED_CANDIDATE:"Cantidades acreditadas · candidato",
  FROZEN:"Cierre congelado",PENDING_ACK:"Pendiente de conciliación",
  PENDING_SIMULATED_CONFIRMATION:"Pago pendiente",PAYMENT_CONFIRMED_SIMULATED:"Pago confirmado simulado",
  RECONCILED:"Conciliado",CANDIDATE:"Candidato",MISSING_MARK:"Marca incompleta",
  VERSION_REVIEW:"Versión pendiente",VERSION_REVIEW_PRESERVE_MANUAL:"Versión pendiente · manual conservada",
  REFERENCE_REVIEW:"Referencia pendiente",DUPLICATE_REFERENCE_REVIEW:"Referencia duplicada · revisar",
  INVALID_TIME:"Hora no válida",INVALID_OFFSET:"Offset no válido",AMBIGUOUS_TIME:"Hora ambigua",
  DOCUMENT_COVERAGE_PENDING:"Cobertura documental pendiente",MARKS_PENDING:"Marcas pendientes",
  ATTENDANCE_UNCONFIRMED:"Asistencia sin acreditar",OBLIGATION_UNKNOWN:"Obligación indeterminada",
  INFORMATIVE_STALE:"Excepción informativa obsoleta",OPENING_UNACCREDITED:"Apertura sin acreditar",
  UNRESOLVED_SOURCE:"Identidad o fuente pendiente",REMOVED_SOURCE_PENDING:"Referencia retirada · revisar"
};
const say=v=>v==null?"Pendiente de acreditar":labels[v]||String(v);
export function mountControlHorario({container,context,authorize,ports,view,onNavigate,onDocument,readOnly=false,newOperationId=null}){
  if(!container||!context||!["inicio","fichajes","calendario","trabajadores","liquidaciones"].includes(view)||typeof authorize!=="function"||
     typeof ports?.query!=="function"||typeof ports?.command!=="function")throw Error("Contrato laboral incompleto");
  const ctx=Object.freeze({...context});
  if(!ctx.scope||!ctx.session||!ctx.subject||!ctx.period||!ctx.worker_id||!ctx.resource)throw Error("Contexto incompleto");
  const doc=container.ownerDocument;
  let disposed=false,serial=0,ctrl=null,busy=false,projection=null,notice="",root=null,pendingImport=null,showUnresolved=false,pendingAdmin=null;
  const operationId=typeof newOperationId==="function"?newOperationId:()=>"UI-"+globalThis.crypto.randomUUID();
  const el=(tag,cls,txt)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=String(txt);return n};
  const icon=name=>{const s=doc.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("aria-hidden","true");const p=doc.createElementNS("http://www.w3.org/2000/svg","path");p.setAttribute("d",icons[name]);s.append(p);return s};
  const btn=(text,fn,{primary=false,disabled=false,ic=null,type="button"}={})=>{
    const b=el("button","vl-button"+(primary?" primary":""));b.type=type;b.disabled=disabled;
    if(ic)b.append(icon(ic));b.append(el("span",null,text));if(fn)b.addEventListener("click",fn);return b
  };
  const card=(title,...children)=>{const c=el("section","vl-card");c.append(el("h3",null,title),...children);return c};
  const tag=(text,warn=false)=>el("span","vl-tag"+(warn?" warn":""),text);
  const cap=t=>el("p","vl-caption",t);
  const row=(...c)=>{const r=el("div","vl-row");r.append(...c);return r};
  const kv=items=>{const dl=el("dl","vl-kv");for(const [k,v] of items)dl.append(el("dt",null,k),el("dd",null,v));return dl};
  const field=(label,type,value="",required=true)=>{const l=el("label",null,label),i=el("input");i.type=type;i.required=required;i.value=value;l.append(i);return [l,i]};
  const isLive=(id,signal)=>!disposed&&id===serial&&!signal.aborted;
  const allow=async(op,resources,id,signal)=>{
    for(const resource of resources){if(!isLive(id,signal)||await authorize({context:ctx,operation:op,period:ctx.period,resource,signal})!==true)return false}
    return isLive(id,signal)
  };
  const worker="worker:"+ctx.worker_id;
  const viewOp=({inicio:"read_close",fichajes:"review",calendario:"calendar",trabajadores:"read_close",liquidaciones:"read_close"})[view];
  const queryName=({inicio:"home",fichajes:"fichajes",calendario:"calendar",trabajadores:"worker",liquidaciones:"liquidation"})[view];
  const schema=({inicio:"HOME",fichajes:"FICHAJES",calendario:"CALENDAR",trabajadores:"WORKER",liquidaciones:"LIQUIDATION"})[view];
  const viewResources=()=>view==="fichajes"?[worker,ctx.resource,...(showUnresolved?["unresolved:"+ctx.resource]:[])]:[worker];
  const args={period:ctx.period,worker:ctx.worker_id,resource:ctx.resource};
  const baseArgs={period:ctx.period,worker:ctx.worker_id};
  const canView=async(id,signal)=>{
    if(!await allow(viewOp,viewResources(),id,signal))return false;
    if(view==="trabajadores"){
      for(let m=1;m<=12;m++){
        const period=ctx.period.slice(0,4)+"-"+String(m).padStart(2,"0");
        for(const operation of ["read_close","calendar"]){
          if(!isLive(id,signal)||await authorize({context:ctx,operation,period,resource:worker,signal})!==true)return false
        }
      }
    }
    return isLive(id,signal)
  };
  const status=el("p","vl-status");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  const body=el("div","vl-stack");
  function clear(message){projection=null;body.replaceChildren();status.textContent=message}
  function deny(){pendingImport=null;pendingAdmin=null;projection=null;notice="";disposed=true;serial++;if(ctrl)ctrl.abort();
    status.textContent="Acceso denegado";root.replaceChildren(status);busy=false}
  function newRun(){if(ctrl)ctrl.abort();ctrl=new AbortController();return [++serial,ctrl.signal]}
  function fail(e){return e?.code==="DENIED"||e?.name==="Denied"?"Acceso denegado":e?.code==="CONFLICT"||e?.name==="Conflict"?"Conflicto de versión. Actualice y revise.":e?.code==="PENDING"||e?.name==="Pending"?"Pendiente de acreditar. No se ha autorizado el efecto.":"Resultado incierto. Consulte o concilie antes de repetir."}
  async function load(){
    if(disposed||busy)return;
    const [id,signal]=newRun();clear("Cargando…");
    try{
      if(!await canView(id,signal))throw {code:"DENIED"};
      const request=view==="fichajes"?{...args,unresolved:showUnresolved}:view==="trabajadores"?{...baseArgs,year:Number(ctx.period.slice(0,4))}:baseArgs;
      const v=await ports.query(queryName,request,{context:ctx,signal});
      if(!await canView(id,signal))throw {code:"DENIED"};
      if(!isLive(id,signal))return;
      if(view==="trabajadores"&&v?.vacation_policy){
        if(!Array.isArray(v.vacation_policy.access_periods))throw {code:"CONFLICT"};
        for(const period of v.vacation_policy.access_periods){
          if(typeof period!=="string"||!/^\d{4}-\d{2}$/.test(period))throw {code:"CONFLICT"};
          if(!isLive(id,signal)||await authorize({context:ctx,operation:"calendar",period,resource:worker,signal})!==true)throw {code:"DENIED"};
        }
      }
      if(!isLive(id,signal))return;
      if(!v||v.period!==ctx.period||v.worker_id!==ctx.worker_id||
          v.schema!==`VISURA-415-${schema}-LAB-1` || (view==="calendario"&&(!Array.isArray(v.days)||v.days.some(r=>r.worker_id!==ctx.worker_id||r.day.slice(0,7)!==ctx.period))) || (view==="trabajadores"&&v.year!==Number(ctx.period.slice(0,4)))||
          (view==="fichajes"&&(v.resource!==ctx.resource||!Array.isArray(v.rows)||v.rows.some(r=>r.worker_id!==ctx.worker_id&&!(showUnresolved&&r.worker_id===null)))))throw {code:"CONFLICT"};
      projection=v;render(v);status.textContent=notice||"Datos de LAB · sin publicación";
    }catch(e){if(isLive(id,signal)){if(e?.code==="DENIED"||e?.name==="Denied")deny();else clear(fail(e))}}
  }
  async function command(name,op,resources,makeArgs,before=null){
    if(disposed||busy||readOnly)return;
    busy=true;const [id,signal]=newRun();
    status.textContent="Comprobando autorización…";
    try{
      if(!await allow(op,resources,id,signal))throw {code:"DENIED"};
      let values=await makeArgs(signal);
      if(!isLive(id,signal))return;
      if(before)values={...values,...await before(signal)};
      if(!await allow(op,resources,id,signal))throw {code:"DENIED"};
      if(name==="import_pdf"||name==="recover_import")pendingImport=values;
      const result=await ports.command(name,values,{context:ctx,signal});
      if(!await allow(op,resources,id,signal))throw {code:"DENIED"};
      if(!await canView(id,signal))throw {code:"DENIED"};
      if(!result||result.status==="RESULT_UNKNOWN")throw Error("Unknown outcome");
      if(name==="import_pdf"||name==="recover_import")pendingImport=null;
      notice="Resultado registrado: "+say(result.status)+(result.replay?" · operación recuperada":"");
    }catch(e){
      if(isLive(id,signal)){notice=fail(e);if(e?.code==="DENIED"||e?.name==="Denied"){deny();return}if(e?.code==="CONFLICT"||e?.name==="Conflict")pendingImport=null;}
    }finally{if(isLive(id,signal))busy=false}
    if(isLive(id,signal))await load();
  }
  function renderHome(v){
    const state=card("Estado del periodo",row(tag(say(v.close_state),v.close_state==="AWAITING_CONFIRMATION"||v.close_state==="STALE_PREPARATION"),tag(say(v.quantity_state),v.quantities===null)),
       cap("Periodo "+v.period+" · trabajador "+v.worker_id+" · versión "+v.version));
    const metrics=el("div","vl-grid");
    for(const [k,name] of [["net_extra","Extras netas"],["night","Nocturnidad"],["holiday","Festivo"]]){
      const value=v.quantities?.reported?.[k];
      const shown=v.quantities?.display?.[k]??value?.h_min;
      metrics.append(card(name,el("div","vl-value",value?shown+" h":"Pendiente de acreditar"),cap(value?"h:min exacto · sin redondeo":"Sin cantidad definitiva")));
    }
    const issues=el("div","vl-list");
    for(const i of v.issues||[])issues.append(el("div","vl-item",i.day+" · "+say(i.reason)));
    for(const i of v.quantities?.informative||[])issues.append(row(tag("Informativa"),cap(i.reason+" · "+i.treatment)));
    if(!issues.children.length)issues.append(cap(v.quantities?"Sin incidencias cuantitativas en esta proyección.":"La revisión no acredita cantidades definitivas."));
    if(v.quantities===null)for(const b of v.blockers||[])issues.append(cap(b.map(x=>Array.isArray(x)?x.join(" / "):say(x)).join(" · ")));
    const pay=card("Pago del periodo de origen",cap(v.payment?say(v.payment.status)+" · "+v.payment.origin_period:"Sin confirmación de pago accesible en esta proyección."));
    const next=card("Siguiente paso",cap(v.close_state==="SENT"?"Consultar el histórico acreditado.":v.close_state==="AWAITING_CONFIRMATION"?"Conciliar el envío simulado; no repetirlo.":"Revisar fuentes e incidencias."),
      ...(typeof onNavigate==="function"?[btn("Abrir Fichajes",()=>onNavigate("fichajes"),{ic:"arrow"})]:[]));
    body.replaceChildren(state,metrics,card("Incidencias y excepciones",issues),pay,next);
  }
  function importForm(v){
    const form=el("form","vl-form");
    const [lf,file]=field("PDF ficticio P0","file");file.accept=".pdf,application/pdf";
    const [lo,op]=field("ID de operación (conservar para conciliación)","text",pendingImport?.operation_id||"");
    const [lv,version]=field("Versión esperada del documento","number",pendingImport?String(pendingImport.expected_version):v.document_version==null?"":String(v.document_version));version.min="0";version.step="1";
    const fields=el("div","vl-fields");fields.append(lo,lv);
    const frozen=v.period_state!=="OPEN";
    if(pendingImport){file.required=false;file.disabled=true;op.readOnly=true;version.readOnly=true;}
    if(readOnly){file.disabled=true;op.disabled=true;version.disabled=true;}
    const submit=btn("Importar PDF",null,{primary:true,ic:"file",type:"submit",disabled:frozen||readOnly||!!pendingImport});
    const reconcile=btn("Conciliar operación",()=>{if(form.reportValidity())send(true)},{ic:"refresh",disabled:readOnly});
    const send=recover=>command(recover?"recover_import":"import_pdf","import",[ctx.resource],async()=>{
      if(recover&&pendingImport)return pendingImport;
      if(pendingImport)throw {code:"CONFLICT"};
      if(!file.files?.[0])throw {code:"PENDING"};
      return {period:ctx.period,resource:ctx.resource,operation_id:op.value,
        expected_version:Number(version.value),data:new Uint8Array(await file.files[0].arrayBuffer())}
    });
    form.addEventListener("submit",e=>{e.preventDefault();if(form.reportValidity())send(false)});
    form.append(cap(pendingImport?"Resultado incierto. Solo conciliación del mismo ID, versión y bytes en memoria.":"Solo perfil artificial P0. Conserve los mismos bytes, versión e ID para conciliar."),lf,fields,row(submit,reconcile));
    return card("Importación de fichajes",form,cap(readOnly?"Vista de evidencia; comandos desactivados.":frozen?"Periodo protegido: no admite nueva importación.":"No se reintenta automáticamente una operación incierta."));
  }
  function sourceDetails(r,v){
    const d=el("details");const summary=el("summary",null,`${r.external_ref||"Referencia pendiente"} · ${say(r.status)} · v${r.source.document_version}`);
    d.append(summary);
    const n=r.normalized;
    d.append(kv([["Trabajador",r.worker_id||"Identidad pendiente"],["Página / ordinal",r.source.page+" / "+r.source.ordinal],
      ["Original",(r.original||[]).join(" → ")||"Sin marcas válidas"],["Registro fuente",r.raw],["Normalizada",n?n.start+" → "+n.end:"Pendiente de acreditar"],
      ["Fecha imputada",n?.imputed_date||"Pendiente de acreditar"],["Lote",r.batch_id],["SHA256",r.source.document_hash],
      ["Versión de revisión",r.review_version]]));
    for(const e of r.events||[]){const detail=el("div","vl-item");detail.append(cap(`Revisión ${e.version} · ${e.reason} · ${e.at} · ${e.actor}`),kv([["Antes",e.before.join(" → ")],["Después",e.after.join(" → ")],["Evidencia",e.evidence]]));d.append(detail)}
    if(r.informative)d.append(row(tag("Informativa · v"+r.informative.version),cap(r.informative.reason+" · "+r.informative.treatment)));
    if(!r.current||r.worker_id!==ctx.worker_id||v.period_state!=="OPEN"||readOnly)return d;
    const form=el("form","vl-form");
    const [ls,start]=field("Entrada ISO con offset","text",n?.start||r.original?.[0]||"");
    const [le,end]=field("Salida ISO con offset","text",n?.end||r.original?.[1]||"");
    const [lm,reason]=field("Motivo de revisión","text");
    const [lj,evidence]=field("Evidencia ficticia","text");
    const values=()=>({...args,source:r.source,expected:r.review_version,after:[start.value,end.value],reason:reason.value,evidence:evidence.value});
    form.addEventListener("submit",e=>{e.preventDefault();if(form.reportValidity())command("correct","review",[worker,ctx.resource],values)});
    const undo=btn("Deshacer revisión",()=>{if(reason.value&&evidence.value)command("undo","review",[worker,ctx.resource],()=>({...values(),undo:true}));else status.textContent="Indique motivo y evidencia."},{disabled:!r.events?.length});
    const note=btn("Registrar informativa",()=>{
      if(!reason.value||!evidence.value){status.textContent="Indique motivo y evidencia.";return}
      command("grant_informative","exception",[worker,ctx.resource],()=>({...args,external_ref:r.external_ref,reason:reason.value,evidence:evidence.value}),
        signal=>ports.query("note_context",{...args,external_ref:r.external_ref},{context:ctx,signal}))
    },{disabled:!n});
    form.append(ls,le,lm,lj,row(btn("Guardar corrección",null,{type:"submit",primary:true}),undo,note),
      cap("Informativa: solo una fuente conciliada y cantidades acreditadas. No convierte una marca incompleta en horas."));
    d.append(form);return d
  }
  function renderFichajes(v){
    const filter=el("input");filter.type="search";filter.placeholder="Buscar referencia o estado";
    const lab=el("label",null,"Filtrar fichajes");lab.append(filter);
    const showHistory=el("input");showHistory.type="checkbox";
    const hl=el("label","vl-row");hl.append(showHistory,el("span",null,"Incluir versiones históricas"));
    const list=el("div","vl-list");
    function show(){
      const q=filter.value.toLocaleLowerCase("es");const rows=(v.rows||[]).filter(r=>(showHistory.checked||r.current)&&
       ((r.external_ref||"")+" "+say(r.status)).toLocaleLowerCase("es").includes(q));
      list.replaceChildren(...rows.map(r=>sourceDetails(r,v)));
      if(!rows.length)list.append(cap("Sin fichajes visibles para este filtro."));
    }
    filter.addEventListener("input",show);showHistory.addEventListener("change",show);show();
    const incidents=el("div","vl-list");
    for(const i of v.issues||[]){
      const box=el("div","vl-item");box.append(row(tag("Pendiente",true),cap(i.day+" · "+say(i.reason))));
      if(v.period_state==="OPEN"&&!readOnly){
        const fm=el("form","vl-form"),[lm,m]=field("Motivo","text"),[le,e]=field("Evidencia ficticia","text");
        fm.addEventListener("submit",ev=>{ev.preventDefault();if(fm.reportValidity())command("grant_unknown","exception",[worker],()=>({period:ctx.period,worker:ctx.worker_id,day:i.day,issue_id:i.issue_id,issue_version:i.version,reason:m.value,evidence:e.value}))});
        fm.append(lm,le,btn("Justificar sin efecto cuantitativo definitivo",null,{type:"submit"}));box.append(fm);
      }
      incidents.append(box);
    }
    if(!incidents.children.length)incidents.append(cap(v.issues_state==="AVAILABLE"?"Sin incidencias de jornada visibles.":"Incidencias no disponibles para este acceso."));
    const unresolved=btn(showUnresolved?"Ocultar identidad pendiente":"Consultar identidades pendientes",()=>{if(!busy){showUnresolved=!showUnresolved;void load()}});
    body.replaceChildren(importForm(v),teamCard("import_team","Contadores de importación","review"),card("Registros y versiones",lab,hl,unresolved,list),card("Incidencias pendientes",incidents));
  }

  const qtext=q=>q==null?"Pendiente de acreditar":q.display!==undefined?q.display+" h:min (exacto)":q.reported.h_min+" h:min";
  const vtext=v=>v==null?"Pendiente de acreditar":String(v);
  const absenceLabels={vacation:"Vacaciones",sick:"Baja / enfermedad",paid_leave:"Permiso retribuido",unpaid_nonrecoverable:"Permiso no recuperable",recoverable:"Permiso recuperable",confirmed_unjustified:"Injustificada confirmada",other:"Otra ausencia"};
  const absenceStates={PLANNED:"Programada",PROBABLE:"Probable",CONFIRMED:"Confirmada",IN_PROGRESS:"En curso",TAKEN:"Disfrutada acreditada",REVIEW:"En revisión",CANCELLED:"Cancelada",DRAFT:"Borrador",ISSUED:"Emitido",DELIVERED:"Entregado",SIGNED:"Firmado",UNKNOWN:"Pendiente de acreditar",ACTIVE:"Vigente",NOT_ACTIVE:"No vigente"};
  const alabel=k=>absenceLabels[k]||k;
  const ast=k=>absenceStates[k]||say(k);
  function choices(label,values){
    const l=el("label",null,label),select=el("select");
    for(const [value,caption] of values){const opt=el("option",null,caption);opt.value=value;select.append(opt)}
    if(values.length)select.value=values[0][0];l.append(select);return [l,select]
  }
  function actionForm(title,fields,submit,callback,disabled=false){
    const fm=el("form","vl-form"),[lm,m]=field("Motivo","text"),[le,e]=field("Evidencia ficticia","text");
    fm.addEventListener("submit",ev=>{ev.preventDefault();if(fm.reportValidity())callback(m.value,e.value)});
    fm.append(el("h4",null,title),...fields,lm,le,btn(submit,null,{type:"submit",primary:true,disabled}));return fm
  }
  function calendarDetail(d,v){
    const det=el("details");det.append(el("summary",null,d.day+" · "+say(d.state)+" · "+(d.classification||"Calendario pendiente")));
    const q=d.quantities;
    det.append(kv([["Jornada prevista",qtext(q.programmed_us)],["Trabajo real",qtext(q.actual_us)],["Trabajo conocido (parcial si revisión)",qtext(q.known_work_us)],["Entrada prevista",vtext(d.planned_start)],["Ordinarias",qtext(q.ordinary_us)],["Extras",qtext(q.extra_us)],["Nocturnidad",qtext(q.night_us)],["Festivo trabajado",qtext(q.holiday_us)],["Festivo civil",d.holiday_civil===null?"No acreditado en esta proyección":d.holiday_civil?"Sí":"No"],["Déficit confirmado",qtext(q.confirmed_deficit_us)],["Versión calendario",vtext(d.calendar_version)],["Versión día",vtext(d.version)],["Reprogramación",vtext(d.move_ref)]]));
    for(const c of d.coverage||[])det.append(cap("Partición · "+alabel(c.kind)+": "+qtext(c.quantity)));
    for(const s of d.sources||[])det.append(cap("Fuente SHA256 "+s[0]+" · página "+s[1]+" / ordinal "+s[2]+" · documento v"+s[3]+" · revisión v"+s[4]));
    for(const c of d.claims||[])det.append(el("div","vl-item",`${alabel(c.kind)} · intervalo ${c.start_minute}–${c.end_minute} min desde inicio previsto · ${c.reason} · ${c.evidence} · ${c.actor} · ${c.at}`));
    for(const i of d.issues||[])det.append(row(tag("Revisión",true),cap(say(i.reason)+" · "+i.version)));
    for(const h of d.history||[])det.append(cap("Auditoría: "+JSON.stringify(h)));
    if(readOnly||v.period_state!=="OPEN"||d.version===null)return det;
    const base=()=>({...baseArgs,day:d.day,expected:d.version});
    const commit=(name,params,m,e)=>command(name,"calendar_change",[worker],()=>({...base(),...params,reason:m,evidence:e}));
    if(d.classification==="UNSCHEDULED")det.append(actionForm("Clasificación excepcional",[],"Clasificar extraordinaria",(m,e)=>commit("extraordinary",{},m,e)));
    if(d.planned_start){
      const [lk,k]=choices("Tipo de cobertura",Object.keys(absenceLabels).filter(x=>x!=="other").map(x=>[x,alabel(x)]));
      const [la,a]=field("Inicio (minuto desde jornada prevista)","number","0"),[lb,b]=field("Fin (minuto desde jornada prevista)","number","480");
      a.min="0";a.max="480";a.step="1";b.min="1";b.max="480";b.step="1";
      det.append(actionForm("Cobertura autorizada",[lk,la,lb],"Registrar cobertura",(m,e)=>commit("coverage",{kind:k.value,start_minute:Number(a.value),end_minute:Number(b.value)},m,e)));
    }
    det.append(actionForm("Conciliación de asistencia",[],"Confirmar revisión de asistencia",(m,e)=>commit("attendance",{},m,e)));
    if(d.classification==="ORDINARY"&&!d.move_ref){
      const targets=v.days.filter(x=>x.classification==="UNSCHEDULED"&&!x.move_ref&&x.version!==null);
      if(targets.length){const [lt,t]=choices("Destino (mismo mes)",targets.map(x=>[x.day,x.day])),[ls,st]=field("Entrada destino ISO con offset","text");
        det.append(actionForm("Reprogramación emparejada",[lt,ls],"Reprogramar jornada",(m,e)=>{
          const dest=targets.find(x=>x.day===t.value);if(!dest)return;
          command("reprogram","calendar_change",[worker],()=>({...baseArgs,source_day:d.day,target_day:dest.day,source_version:d.version,target_version:dest.version,target_start:st.value,reason:m,evidence:e}))
        }));
      }
    }
    return det
  }
  function renderCalendar(v){
    const [lm,mode]=choices("Vista",[["month","Mes"],["week","Semana"]]);
    const weeks=[...new Set(v.days.map(d=>d.week_start))];
    const [lw,week]=choices("Semana de inicio",weeks.map(w=>[w,w]));
    const list=el("div","vl-list");
    function show(){week.disabled=mode.value!=="week";list.replaceChildren(...v.days.filter(d=>mode.value==="month"||d.week_start===week.value).map(d=>calendarDetail(d,v)))}
    mode.addEventListener("change",show);week.addEventListener("change",show);show();
    const forecast=el("div","vl-list");
    const [ld,start]=field("Inicio previsión (30 días naturales)","date",v.days[0].day);
    start.min=v.days[0].day;start.max=v.days.at(-1).day;
    async function coverage(){
      if(disposed||busy)return;const [id,signal]=newRun();forecast.replaceChildren();status.textContent="Consultando cobertura…";
      try{
        if(!await allow("calendar",[worker,"roster"],id,signal))throw {code:"DENIED"};
        const val=await ports.query("coverage",{...baseArgs,start:start.value},{context:ctx,signal});
        if(!val||val.schema!=="VISURA-415-COVERAGE-LAB-1"||val.period!==ctx.period||val.worker_id!==ctx.worker_id||val.start!==start.value||!Array.isArray(val.days)||val.days.length!==30)throw {code:"CONFLICT"};
        for(const period of [...new Set(val.days.map(d=>d.day.slice(0,7)))]){
          if(!isLive(id,signal)||await authorize({context:ctx,operation:"calendar",period,resource:"roster",signal})!==true)throw {code:"DENIED"};
        }
        if(!await allow("calendar",[worker,"roster"],id,signal))throw {code:"DENIED"};
        if(!isLive(id,signal))return;
        forecast.replaceChildren(...val.days.map(d=>{
          const box=el("div","vl-item");box.append(row(el("strong",null,d.day),tag(d.alert_level==="ROJO"?"Alerta roja · más de 3 ausentes":d.alert_level==="AMARILLO"?"Alerta amarilla · 3 ausentes":"Sin alerta acreditada",d.alert)),
           cap(`Confirmadas ${d.confirmed} · Probables ${d.probable} · Vigencia/inventario pendientes ${d.unknown} · No vigentes ${d.not_active}`),
           cap("Disponibilidad estimada: "+vtext(d.available)+(d.complete?" · Inventario completo":" · Inventario incompleto")),cap(Object.entries(d.categories||{}).map(([k,n])=>alabel(k)+": "+n).join(" · ")));return box}));
        status.textContent="Previsión ficticia · no equivale a asistencia real";
      }catch(e){if(isLive(id,signal)){forecast.replaceChildren();if(e?.code==="DENIED"||e?.name==="Denied")deny();else status.textContent=fail(e)}}
    }
    body.replaceChildren(card("Calendario de jornada",row(lm,lw),cap("Semana limitada al mes seleccionado por el host. Previsto y real no se confunden."),list),
      card("Cobertura de personal · próximos 30 días",ld,btn("Consultar cobertura",coverage,{ic:"refresh"}),cap("Alerta informativa de personas únicas, confirmadas o probables. No es dotación mínima ni evidencia de trabajo."),forecast),
      vacationPlanCard(Number(ctx.period.slice(0,4))));
  }
  // Collective views are explicit, read-only projections; server owns membership and exacts.
  function teamCard(name,title,op){
    const output=el("div","vl-stack");
    const c=card(title,cap("Consulta del conjunto autorizado · no modifica datos."),btn("Consultar "+title.toLowerCase(),async()=>{
      if(disposed||busy)return;
      const [id,signal]=newRun();output.replaceChildren(cap("Cargando…"));
      const year=Number(ctx.period.slice(0,4));
      const periods=name==="import_team"?[ctx.period]:Array.from({length:12},(_,i)=>`${year}-${String(i+1).padStart(2,"0")}`);
      const teamAllow=async(period,resource)=>isLive(id,signal)&&await authorize({context:ctx,operation:op,period,resource,signal})===true;
      try{
        for(const p of periods)if(!await teamAllow(p,"roster"))throw {code:"DENIED"};
        if(!await canView(id,signal))throw {code:"DENIED"};
        const v=await ports.query(name,name==="import_team"?baseArgs:{...baseArgs,year},{context:ctx,signal});
        if(!isLive(id,signal))return;
        const expected=({import_team:"IMPORT-TEAM",vacation_team:"VACATION-TEAM",annual_team:"ANNUAL-TEAM"})[name];
        if(!v||v.schema!==`VISURA-415-${expected}-LAB-1`||v.period!==ctx.period||v.worker_id!==ctx.worker_id||(name!=="import_team"&&v.year!==year))throw {code:"CONFLICT"};
        for(const p of periods)if(!await teamAllow(p,"roster"))throw {code:"DENIED"};
        if(name==="vacation_team"){
          if(!Array.isArray(v.rows))throw {code:"CONFLICT"};
          for(const r of v.rows){
            if(!r.worker_id||!r.vacation)throw {code:"CONFLICT"};
            if(!Array.isArray(r.vacation.access_periods))throw {code:"CONFLICT"};
            for(const p of new Set([...periods,...r.vacation.access_periods])){
              if(typeof p!=="string"||!/^\d{4}-\d{2}$/.test(p))throw {code:"CONFLICT"};
              if(!await teamAllow(p,"worker:"+r.worker_id))throw {code:"DENIED"};
            }
            for(const d of r.documents||[]){
              let p=d.start.slice(0,7);const last=d.end.slice(0,7);
              for(let i=0;p<=last&&i<1200;i++){
                if(!await teamAllow(p,"worker:"+r.worker_id))throw {code:"DENIED"};
                let y=Number(p.slice(0,4)),m=Number(p.slice(5,7));p=`${m===12?y+1:y}-${String(m===12?1:m+1).padStart(2,"0")}`;
              }
              if(p<=last)throw {code:"CONFLICT"};
            }
          }
        }else if(name==="import_team"){
          if(!Array.isArray(v.access_resources)||!v.access_resources.includes("roster"))throw {code:"CONFLICT"};
          for(const r of v.access_resources)if(typeof r!=="string"||!await teamAllow(ctx.period,r))throw {code:"DENIED"};
        }else if(name==="annual_team"){
          if(!v.roster_members||!Array.isArray(v.workers))throw {code:"CONFLICT"};
          const members=new Set(Object.values(v.roster_members).flat());
          if(v.workers.some(r=>!members.has(r.worker_id)))throw {code:"CONFLICT"};
          for(const [p,ws] of Object.entries(v.roster_members)){
            if(!periods.includes(p)||!Array.isArray(ws))throw {code:"CONFLICT"};
            for(const w of ws)if(!await teamAllow(p,"worker:"+w))throw {code:"DENIED"};
          }
        }
        if(!await canView(id,signal))throw {code:"DENIED"};
        if(!isLive(id,signal))return;
        if(name==="import_team"){
          const captions={current_rows:"Filas actuales",reconciled_rows:"Marcas conciliadas",review_rows:"Filas en revisión",unresolved_rows:"Identidades pendientes",historical_rows:"Filas históricas (no sumar)",removed_references:"Referencias retiradas",nonextracted_pages:"Páginas no extraídas"};
          output.replaceChildren(kv(Object.entries(v.counts||{}).map(([k,n])=>[captions[k]||k,vtext(n)])),cap("Documentos "+vtext(v.documents)+" · Versiones "+vtext(v.versions)+" · Inventario de fuente; no certifica cierre ni asistencia."));
        }else if(name==="vacation_team"){
          output.replaceChildren(...v.rows.map(r=>card(r.worker_id,kv([["Derecho calculado",vtext(r.vacation.calculated_days)],["Derecho aplicable",vtext(r.vacation.right_days)],["Disfrutadas",vtext(r.vacation.counts.taken_days)],["Programadas",vtext(r.vacation.counts.planned_days)],["En curso",vtext(r.vacation.counts.in_progress_days)],["Arrastre acreditado",vtext(r.vacation.carry_in?.days)],["Pendientes",vtext(r.vacation.pending_days)],["Exceso",vtext(r.vacation.excess_days)],["Pendiente suministrado (referencia)",vtext(r.vacation.supplied_balance?.pending_days)],["Corte",vtext(r.vacation.cutoff)],["Estado",say(r.vacation.state)]]),
            kv([["Días documentados",vtext(r.administrative?.documented_days)],["Días entregados",vtext(r.administrative?.delivered_days)],["Días firmados",vtext(r.administrative?.signed_days)],["Pendientes de entrega (documentados)",vtext(r.administrative?.pending_delivery_days)],["Pendientes de firma (documentados)",vtext(r.administrative?.pending_signature_days)]]),
            ...r.documents.map(d=>row(cap(d.document_id+" · v"+d.version+" · "+ast(d.state)+" · "+d.start+" → "+d.end),cap("Entrega: "+vtext(d.delivery_at)+" · Firma: "+vtext(d.signature_at)+" · Evidencia: "+vtext(d.evidence)))),cap("Días únicos de justificantes suministrados; no acredita inventario completo, disfrute, firma ni entrega real."))));
        }else{
          output.replaceChildren(cap(v.annual_complete?"Ejercicio completo acreditado":"Parcial · solo cierres acreditados"),kv(Object.entries(v.annual_closed_only||{}).map(([k,q])=>[quantityLabels[k]||k,qtext(q)])),
            ...v.workers.map(r=>card(r.worker_id,kv(Object.entries(r.closed_only).map(([k,q])=>[quantityLabels[k]||k,qtext(q)])))),
            card("Meses del ejercicio",...v.months.map(m=>row(cap(m.period+" · "+say(m.state)),cap("Extras netas: "+qtext(m.quantities?.net_extra_us))))),cap("Sin sumar aperturas o déficits remanentes repetidos."));
        }
      }catch(e){if(isLive(id,signal)){if(e?.code==="DENIED"||e?.name==="Denied")deny();else output.replaceChildren(cap(fail(e)))}}
    }),output);
    return c;
  }
  function vacationPolicyCard(v){
    const p=v.vacation_policy;
    if(!p)return card("Derecho anual · evidencia",cap("Política no disponible en esta proyección."));
    return card("Derecho anual · CP024 §19.7",kv([["Días de vínculo",vtext(p.employment_days)],["Derecho calculado",vtext(p.calculated_days)],["Derecho aplicable",vtext(p.right_days)],["Ajuste autorizado",vtext(p.adjustment?.days)],["Disfrutadas",vtext(p.counts.taken_days)],["Reservadas",vtext(p.counts.planned_days)],["En curso",vtext(p.counts.in_progress_days)],["Arrastre acreditado",vtext(p.carry_in?.days)],["Pendiente",vtext(p.pending_days)],["Exceso",vtext(p.excess_days)],["Corte",vtext(p.cutoff)],["Versión inventario",vtext(p.inventory_version)]]),
      ...(p.adjustment_history||[]).map(a=>cap("Ajuste v"+a.version+" · "+a.state+" · "+a.actor+" · "+a.reason+" · "+a.at+" · "+a.evidence)),
      ...(p.event_history||[]).map(r=>cap("Evento "+r.event.event_id+" · revisión "+r.revision+" · "+ast(r.event.state)+" · "+r.event.version+" · "+r.event.evidence)),
      ...(p.issues||[]).map(i=>cap("Pendiente: "+i)),
      ...(p.supplied_discrepancy?[cap("Diferencia con saldo suministrado: conservar ambas evidencias y revisar.")]:[]),
      cap("Solo 2026/2027. Sin caducidad, prioridad de consumo ni disfrute inferido por fecha."));
  }
  /* CP011 · 0.10.1: interfaz del Bloque A. Solo comandos del dominio; sin cálculo de
   * vacaciones ni vigencias en JS. El operation_id se crea una vez por intención y se
   * conserva si el resultado es incierto, para conciliar en lugar de repetir. */
  const adminKinds={REGISTER:"Alta",CORRECT:"Corrección",PROPOSED:"Propuesta",APPROVED:"Aprobado",REVOKED:"Revocado"};
  const adminOutcome={COMMITTED:"Registrado",SENT_PERIOD_CONFLICT:"Conflicto con mes enviado · no aplicado"};
  const adminOps={register_employment:"admin_employment",correct_employment:"admin_employment",propose_adjustment:"propose_adjustment",approve_adjustment:"approve_adjustment",revoke_adjustment:"approve_adjustment",reconcile_admin:"read_admin",
    plan_vacation:"plan_vacation",reschedule_vacation:"plan_vacation",cancel_vacation:"plan_vacation",confirm_vacation_taken:"confirm_vacation",close_vacation_inventory:"close_inventory",record_vacation_carry:"admin_carry",
    issue_vacation_document:"vacation_document",record_document_delivery:"document_admin",record_document_signature:"document_admin"};
  const yearPeriods=year=>Array.from({length:12},(_,i)=>`${year}-${String(i+1).padStart(2,"0")}`);
  const allowYear=async(op,resource,year,id,signal)=>{
    for(const period of yearPeriods(year)){if(!isLive(id,signal)||await authorize({context:ctx,operation:op,period,resource,signal})!==true)return false}
    return isLive(id,signal)
  };
  function adminText(a){
    const e=a.employment;
    return kv([["Origen de la ficha",({ADMINISTERED:"Administrada",SUPPLIED:"Suministrada (sin revisiones)",NONE:"Sin ficha"})[a.employment_source]||a.employment_source],
      ["Alta",e?vtext(e.start):"Pendiente de acreditar"],["Baja",e?(e.end_known?(e.end||"Vigente sin baja"):"Pendiente de acreditar"):"Pendiente de acreditar"],
      ["Versión de ficha",vtext(e?.version)],["Días de vínculo "+a.year,vtext(a.entitlement.employment_days)],
      ["Derecho calculado",vtext(a.entitlement.calculated_days)],["Ajuste activo",a.active_adjustment?a.active_adjustment.days+" días · v"+a.active_adjustment.version:"Sin ajuste (no equivale a cero)"],
      ["Propuesta pendiente",a.pending_proposal==null?"Ninguna":"Nº "+a.pending_proposal]])
  }
  async function adminCommand(name,values,output,reopen){
    if(disposed||busy||readOnly)return;
    busy=true;const [id,signal]=newRun();const year=Number(ctx.period.slice(0,4));
    const target="worker:"+((name==="reconcile_admin"&&pendingAdmin?pendingAdmin.values.worker:values.worker)||ctx.worker_id);
    const op=name==="reconcile_admin"?(pendingAdmin?adminOps[pendingAdmin.name]:"read_admin"):adminOps[name];
    output.replaceChildren(cap("Comprobando autorización…"));
    let result=null,message="";
    try{
      if(!await allowYear(op,target,year,id,signal))throw {code:"DENIED"};
      if(name!=="reconcile_admin")pendingAdmin={name,values};
      result=await ports.command(name,values,{context:ctx,signal});
      if(!await allowYear(op,target,year,id,signal))throw {code:"DENIED"};
      if(!result||result.schema!=="VISURA-415-ADMIN-LAB-1"||!adminOutcome[result.outcome])throw Error("Unknown outcome");
      pendingAdmin=null;
      message=adminOutcome[result.outcome]+(result.version!=null?" · versión "+result.version:"")+(result.replayed?" · operación ya registrada (sin repetir efecto)":"");
      if(result.outcome==="SENT_PERIOD_CONFLICT")message+=" · meses: "+result.frozen_periods.join(", ");
      if(result.m3_preview&&result.m3_preview.written===false&&result.m3_preview.natural_days_changed)message+=" · vista previa de jornada: "+result.m3_preview.natural_days_changed+" días en "+result.m3_preview.periods.join(", ")+" (no escrito en jornada ni liquidación)";
      if(result.remainders?.length)message+=" · resto en revisión: "+result.remainders.map(r=>r.start+" → "+r.end).join(", ");
      if(result.document_id)message+=" · documento "+result.document_id+" · "+(docStates[result.state]||result.state)+(result.sha256?" · SHA256 "+result.sha256.slice(0,12)+"…":"");
    }catch(e){
      if(!isLive(id,signal))return;
      if(e?.code==="DENIED"||e?.name==="Denied"){deny();return}
      // Conflicto o pendiente: el efecto no se aplicó; se puede preparar otra intención.
      if(e?.code==="CONFLICT"||e?.name==="Conflict"||e?.code==="PENDING"||e?.name==="Pending")pendingAdmin=null;
      message=fail(e);
    }finally{if(isLive(id,signal))busy=false}
    if(!isLive(id,signal))return;
    notice=message;
    if(result&&name!=="reconcile_admin"){await load();return}
    reopen(message);
  }
  function adminCard(v){
    const output=el("div","vl-stack");
    const year=v.year;
    async function open(message=""){
      if(disposed||busy)return;
      const [id,signal]=newRun();output.replaceChildren(cap("Cargando…"));
      try{
        if(!await allowYear("read_admin",worker,year,id,signal))throw {code:"DENIED"};
        const a=await ports.query("employment_admin",{worker:ctx.worker_id,year},{context:ctx,signal});
        if(!isLive(id,signal))return;
        if(!a||a.schema!=="VISURA-415-ADMIN-LAB-1"||a.worker_id!==ctx.worker_id||a.year!==year||!a.entitlement||!Array.isArray(a.employment_history)||!Array.isArray(a.adjustments))throw {code:"CONFLICT"};
        if(!await allowYear("read_admin",worker,year,id,signal))throw {code:"DENIED"};
        renderAdmin(a,message);
      }catch(e){if(isLive(id,signal)){if(e?.code==="DENIED"||e?.name==="Denied")deny();else output.replaceChildren(cap(fail(e)))}}
    }
    const warn=m=>output.replaceChildren(el("p","vl-alert",m),...Array.from(output.children));
    function renderAdmin(a,message){
      const parts=[];
      if(message)parts.push(el("p","vl-alert",message));
      if(pendingAdmin)parts.push(el("p","vl-alert","Hay una operación con resultado incierto ("+pendingAdmin.values.operation_id+"). Concíliela antes de repetir."),
        btn("Conciliar operación",()=>adminCommand("reconcile_admin",{operation_id:pendingAdmin.values.operation_id},output,m=>open(m)),{primary:true,disabled:readOnly}));
      parts.push(adminText(a));
      if(a.active_adjustment_stale)parts.push(el("p","vl-alert","El ajuste activo se aprobó sobre otra versión de la ficha: no se aplica hasta revisarlo."));
      const hist=el("div","vl-list");
      for(const r of a.employment_history)hist.append(row(tag(adminKinds[r.kind]||r.kind),cap("Rev. "+r.revision+" · "+vtext(r.employment.start)+" → "+(r.employment.end_known?(r.employment.end||"vigente"):"pendiente")+" · "+r.actor+" · "+r.reason+" · "+r.at+(r.previous_version?" · anterior "+r.previous_version:""))));
      if(!a.employment_history.length)hist.append(cap("Sin revisiones administradas."));
      const adj=el("div","vl-list");
      for(const x of a.adjustments)adj.append(row(tag(adminKinds[x.kind]||x.kind,x.kind==="REVOKED"),cap("Nº "+x.sequence+" · "+(x.kind==="PROPOSED"?x.proposed_days+" días propuestos (calculado "+vtext(x.calculated_days)+")":x.kind==="APPROVED"?x.right.days+" días aprobados · propuesta "+x.proposal_sequence:"revocado")+" · ficha "+vtext(x.employment_version)+" · "+x.actor+" · "+x.reason+" · "+x.at)));
      if(!a.adjustments.length)adj.append(cap("Sin ajustes. El derecho aplicable es el calculado."));
      const conflicts=a.conflicts.map(c=>el("p","vl-alert","Conflicto registrado "+c.operation_id+": afecta a meses enviados "+c.periods.join(", ")+". No se ha aplicado; requiere tratamiento excepcional."));
      parts.push(card("Historial de la ficha",hist),card("Ajustes del derecho "+year,adj),...conflicts);
      if(!readOnly){
        const lock=pendingAdmin!==null;
        // Corrección de vigencia
        const [ls,start]=field("Alta","date",a.employment?.start||"",false);
        const unknownStart=el("input");unknownStart.type="checkbox";unknownStart.checked=a.employment!=null&&a.employment.start==null;
        const lu=el("label",null,"Alta desconocida");lu.append(unknownStart);
        const [le,end]=field("Baja","date",a.employment?.end||"",false);
        const [lk,known]=choices("Situación de la baja",[["known","Acreditada (con fecha o vigente sin baja)"],["unknown","Pendiente de acreditar"]]);
        if(a.employment&&!a.employment.end_known)known.value="unknown";
        const correct=actionForm(a.employment?"Corregir vigencia":"Registrar vigencia",[ls,lu,le,lk],"Guardar vigencia",(m,e)=>{
          if(known.value==="unknown"&&end.value){warn("Una baja pendiente de acreditar no puede llevar fecha.");return}
          adminCommand("correct_employment",{worker:ctx.worker_id,operation_id:operationId(),expected_version:a.employment_version,
            start:unknownStart.checked||!start.value?null:start.value,end:end.value||null,end_known:known.value==="known",reason:m,evidence:e},output,msg=>open(msg))
        },lock||!a.employment);
        // Propuesta de ajuste
        const [ld,days]=field("Días propuestos (enteros ≥ 0)","number","",true);days.min="0";days.step="1";
        const propose=actionForm("Proponer ajuste del derecho "+year,[ld,cap("Derecho calculado: "+vtext(a.entitlement.calculated_days)+" días. Un cero propuesto es un ajuste explícito.")],"Registrar propuesta",(m,e)=>{
          const n=Number(days.value);
          if(!Number.isInteger(n)||n<0||days.value===""){warn("Indique un número entero de días mayor o igual que cero.");return}
          adminCommand("propose_adjustment",{worker:ctx.worker_id,year,operation_id:operationId(),expected_version:a.adjustment_version,days:n,reason:m,evidence:e},output,msg=>open(msg))
        },lock||a.entitlement.calculated_days==null);
        parts.push(correct,propose);
        if(a.pending_proposal!=null){
          const p=a.adjustments.find(x=>x.sequence===a.pending_proposal);
          parts.push(actionForm("Aprobar propuesta Nº "+a.pending_proposal,[cap(p.proposed_days+" días propuestos por "+p.actor+" sobre la ficha "+p.employment_version)],"Aprobar ajuste",(m,e)=>
            adminCommand("approve_adjustment",{worker:ctx.worker_id,year,operation_id:operationId(),expected_version:a.adjustment_version,proposal:a.pending_proposal,reason:m,evidence:e},output,msg=>open(msg)),lock));
        }
        if(a.active_adjustment)parts.push(actionForm("Revocar ajuste activo",[cap("Se volverá a aplicar el derecho calculado. El historial se conserva.")],"Revocar ajuste",(m,e)=>
          adminCommand("revoke_adjustment",{worker:ctx.worker_id,year,operation_id:operationId(),expected_version:a.adjustment_version,reason:m,evidence:e},output,msg=>open(msg)),lock));
        // Alta de una ficha nueva (otra identidad laboral; no crea cuenta VISURA)
        const [lw,newWorker]=field("Identidad laboral nueva (worker_id)","text","",true);newWorker.pattern="[A-Za-z0-9_.:\\-]{1,48}";
        const [lns,newStart]=field("Alta","date","",false);
        const nu=el("input");nu.type="checkbox";const lnu=el("label",null,"Alta desconocida");lnu.append(nu);
        const [lne,newEnd]=field("Baja","date","",false);
        const register=actionForm("Alta de nueva ficha laboral",[lw,lns,lnu,lne,cap("No crea cuenta VISURA ni correspondencias de fichaje.")],"Dar de alta",(m,e)=>{
          if(!/^[A-Za-z0-9_.:-]{1,48}$/.test(newWorker.value)){warn("Identidad laboral no válida.");return}
          adminCommand("register_employment",{worker:newWorker.value,operation_id:operationId(),expected_version:0,start:nu.checked||!newStart.value?null:newStart.value,end:newEnd.value||null,end_known:true,reason:m,evidence:e},output,msg=>open(msg))
        },lock);
        parts.push(register);
      }else parts.push(cap("Vista de solo lectura: las acciones administrativas no están disponibles."));
      output.replaceChildren(...parts);
    }
    return card("Administración laboral · ficha y ajustes",cap("Revisiones versionadas; ninguna acción borra historial ni reabre meses enviados."),
      btn("Abrir administración laboral",()=>open(notice&&pendingAdmin?notice:""),{ic:"file"}),output);
  }
  /* 0.11.1 · interfaz del Bloque B: planificación y seguimiento de vacaciones.
   * Reserva ≠ disfrute: «Disfrutada» solo por confirmación explícita con evidencia. */
  const vacStates={PLANNED:"Programada",PROBABLE:"En revisión",CONFIRMED:"Confirmada",IN_PROGRESS:"En curso",TAKEN:"Disfrutada (acreditada)",CANCELLED:"Anulada"};
  const vacKinds={PLAN:"Programación",RESCHEDULE:"Reprogramación",CANCEL:"Anulación",CONFIRM_TAKEN:"Confirmación de disfrute",REMAINDER:"Resto en revisión"};
  const openVac=["PLANNED","PROBABLE","CONFIRMED","IN_PROGRESS"];
  const isoDay=/^\d{4}-\d{2}-\d{2}$/;
  function vacationPlanCard(year){
    const output=el("div","vl-stack");
    async function open(message=""){
      if(disposed||busy)return;
      const [id,signal]=newRun();output.replaceChildren(cap("Cargando…"));
      try{
        if(!await allowYear("read_admin",worker,year,id,signal))throw {code:"DENIED"};
        const a=await ports.query("vacation_admin",{worker:ctx.worker_id,year},{context:ctx,signal});
        if(!isLive(id,signal))return;
        if(!a||a.schema!=="VISURA-415-ADMIN-LAB-1"||a.worker_id!==ctx.worker_id||a.year!==year||!Array.isArray(a.events)||!Array.isArray(a.conflicts)||!Array.isArray(a.access_periods))throw {code:"CONFLICT"};
        if(a.events.some(e=>e.current?.worker_id!==ctx.worker_id))throw {code:"CONFLICT"};
        for(const period of a.access_periods){
          if(typeof period!=="string"||!/^\d{4}-\d{2}$/.test(period))throw {code:"CONFLICT"};
          if(!isLive(id,signal)||await authorize({context:ctx,operation:"read_admin",period,resource:worker,signal})!==true)throw {code:"DENIED"};
        }
        if(!await allowYear("read_admin",worker,year,id,signal))throw {code:"DENIED"};
        renderPlan(a,message);
      }catch(e){if(isLive(id,signal)){if(e?.code==="DENIED"||e?.name==="Denied")deny();else output.replaceChildren(cap(fail(e)))}}
    }
    const warn=m=>output.replaceChildren(el("p","vl-alert",m),...Array.from(output.children));
    const run=(name,values)=>adminCommand(name,{worker:ctx.worker_id,operation_id:operationId(),...values},output,m=>open(m));
    const validRange=(a,b)=>isoDay.test(a)&&isoDay.test(b)&&a<=b;
    function renderPlan(a,message){
      const parts=[],lock=pendingAdmin!==null;
      if(message)parts.push(el("p","vl-alert",message));
      if(pendingAdmin)parts.push(el("p","vl-alert","Hay una operación con resultado incierto ("+pendingAdmin.values.operation_id+"). Concíliela antes de repetir."),
        btn("Conciliar operación",()=>adminCommand("reconcile_admin",{operation_id:pendingAdmin.values.operation_id},output,m=>open(m)),{primary:true,disabled:readOnly}));
      const inv=a.inventory;
      parts.push(kv([["Inventario "+year,inv?inv.version+" · "+(inv.complete?"completo":"incompleto")+" · corte "+inv.cutoff:"Sin inventario cerrado (saldo pendiente)"],
        ["Eventos en inventario",inv?vtext(inv.events.length):"—"],
        ...(year>=2027?[["Arrastre acreditado",a.carry?a.carry.days+" días · origen "+a.carry.origin_version:"Sin arrastre acreditado (no equivale a cero)"]]:[])]));
      if(a.inventory_stale)parts.push(el("p","vl-alert","El inventario ya no coincide con los eventos actuales: el saldo queda pendiente hasta cerrar un inventario nuevo."));
      for(const c of a.conflicts)parts.push(el("p","vl-alert","Conflicto registrado "+c.operation_id+": afecta a meses enviados "+c.periods.join(", ")+". No se ha aplicado."));
      const list=el("div","vl-list");
      for(const e of a.events){
        const cur=e.current,d=el("details");
        d.append(el("summary",null,e.event_id+" · "+(vacStates[cur.state]||cur.state)+" · "+cur.start+" → "+cur.end+" · v"+e.version));
        const hist=el("div","vl-list");
        for(const r of e.history)hist.append(row(tag(vacKinds[r.kind]||r.kind,r.kind==="CANCEL"),cap("Rev. "+r.revision+" · "+(vacStates[r.event.state]||r.event.state)+" · "+r.event.start+" → "+r.event.end+" · "+r.actor+" · "+r.reason+" · "+r.at)));
        d.append(hist);
        if(!readOnly&&openVac.includes(cur.state)){
          const [ls,s1]=field("Nuevo inicio","date",cur.start),[le,e1]=field("Nuevo fin","date",cur.end);
          d.append(actionForm("Reprogramar "+e.event_id,[ls,le],"Reprogramar",(m,ev)=>{
            if(!validRange(s1.value,e1.value)){warn("Indique un intervalo válido (inicio ≤ fin).");return}
            run("reschedule_vacation",{event_id:e.event_id,start:s1.value,end:e1.value,expected_version:e.version,reason:m,evidence:ev})},lock));
          const [lts,ts]=field("Disfrutado desde","date",cur.start),[lte,te]=field("Disfrutado hasta","date",cur.end);
          d.append(actionForm("Confirmar disfrute de "+e.event_id,[lts,lte,cap("Solo días ya disfrutados y acreditados. Si confirma una parte, el resto queda en revisión.")],"Confirmar disfrute",(m,ev)=>{
            if(!validRange(ts.value,te.value)||ts.value<cur.start||te.value>cur.end){warn("El disfrute debe estar dentro de la reserva.");return}
            run("confirm_vacation_taken",{event_id:e.event_id,taken_start:ts.value,taken_end:te.value,expected_version:e.version,reason:m,evidence:ev})},lock));
          d.append(actionForm("Anular "+e.event_id,[cap("La anulación se conserva en el historial.")],"Anular reserva",(m,ev)=>
            run("cancel_vacation",{event_id:e.event_id,expected_version:e.version,reason:m,evidence:ev}),lock));
        }
        list.append(d);
      }
      if(!a.events.length)list.append(cap("Sin eventos administrados en "+year+". No acredita saldo cero."));
      parts.push(card("Eventos de vacaciones "+year,list));
      if(!readOnly){
        const [li,evId]=field("Identificador del evento","text","",true);evId.pattern="[A-Za-z0-9_.:\\-]{1,40}";
        const [lps,ps]=field("Inicio","date","",true),[lpe,pe]=field("Fin","date","",true);
        parts.push(actionForm("Programar vacaciones",[li,lps,lpe,cap("Una reserva no acredita disfrute ni aprueba cobertura de jornada.")],"Programar",(m,ev)=>{
          if(!/^[A-Za-z0-9_.:-]{1,40}$/.test(evId.value)){warn("Identificador no válido.");return}
          if(!validRange(ps.value,pe.value)){warn("Indique un intervalo válido (inicio ≤ fin).");return}
          run("plan_vacation",{event_id:evId.value,start:ps.value,end:pe.value,expected_version:0,reason:m,evidence:ev})},lock));
        const [lc,cut]=field("Fecha de corte","date","",true);
        const [lcomp,comp]=choices("¿Inventario completo?",[["no","No · faltan eventos por registrar"],["yes","Sí · están todos los eventos del ejercicio"]]);
        parts.push(actionForm("Cerrar inventario "+year,[lc,lcomp,cap("Instantánea de los eventos actuales. Si cambian después, el saldo vuelve a pendiente.")],"Cerrar inventario",(m,ev)=>{
          if(!isoDay.test(cut.value)||cut.value.slice(0,4)!==String(year)){warn("La fecha de corte debe pertenecer al ejercicio "+year+".");return}
          run("close_vacation_inventory",{year,cutoff:cut.value,complete:comp.value==="yes",expected_version:a.inventory_version,reason:m,evidence:ev})},lock));
        if(year===2027){
          const [ld,cd]=field("Días de arrastre (enteros ≥ 0)","number","",true);cd.min="0";cd.step="1";
          const [lo,ov]=field("Versión del inventario 2026 de origen","text","",true);
          parts.push(actionForm("Registrar arrastre 2026 → 2027",[ld,lo,cap("Requiere inventario 2026 completo y vigente. Un cero explícito es válido.")],"Registrar arrastre",(m,ev)=>{
            const n=Number(cd.value);
            if(cd.value===""||!Number.isInteger(n)||n<0){warn("Indique un número entero de días mayor o igual que cero.");return}
            run("record_vacation_carry",{origin_year:2026,target_year:2027,days:n,origin_version:ov.value,expected_version:a.carry_version,reason:m,evidence:ev})},lock));
        }
      }else parts.push(cap("Vista de solo lectura: las acciones de planificación no están disponibles."));
      parts.push(cap(a.m3_note));
      output.replaceChildren(...parts);
    }
    return card("Planificación de vacaciones · "+year,cap("Reservas, disfrute acreditado, inventario y arrastre. El saldo lo calcula el motor."),
      btn("Abrir planificación de vacaciones",()=>open(notice&&pendingAdmin?notice:""),{ic:"clock"}),output);
  }
  /* 0.12.1 · interfaz del Bloque C: documentos de vacaciones. Constancia administrativa
   * simulada: no es firma electrónica, envío real ni documento de nómina. */
  const docKinds={COMMUNICATION:"Comunicación de vacaciones programadas",TAKEN_CERTIFICATE:"Justificante de vacaciones disfrutadas"};
  const docStates={ISSUED:"Emitido",DELIVERED:"Entregado (constancia)",SIGNED:"Firmado (constancia)",PREVIEW:"Vista previa"};
  const isoMoment=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?[+-]\d{2}:\d{2}$/;
  const hex=buf=>Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,"0")).join("");
  function vacationDocsCard(year){
    const output=el("div","vl-stack");
    const warn=m=>output.replaceChildren(el("p","vl-alert",m),...Array.from(output.children));
    const run=(name,values)=>adminCommand(name,{worker:ctx.worker_id,operation_id:operationId(),...values},output,m=>open(m));
    async function allowPeriods(op,periods,id,signal){
      for(const period of periods){
        if(typeof period!=="string"||!/^\d{4}-\d{2}$/.test(period))throw {code:"CONFLICT"};
        if(!isLive(id,signal)||await authorize({context:ctx,operation:op,period,resource:worker,signal})!==true)return false
      }
      return isLive(id,signal)
    }
    async function open(message=""){
      if(disposed||busy)return;
      const [id,signal]=newRun();output.replaceChildren(cap("Cargando…"));
      try{
        if(!await allowYear("read_document",worker,year,id,signal)||!await allowYear("read_admin",worker,year,id,signal))throw {code:"DENIED"};
        const docs=await ports.query("vacation_documents_admin",{worker:ctx.worker_id,year},{context:ctx,signal});
        const plan=await ports.query("vacation_admin",{worker:ctx.worker_id,year},{context:ctx,signal});
        if(!isLive(id,signal))return;
        for(const x of [docs,plan])if(!x||x.schema!=="VISURA-415-ADMIN-LAB-1"||x.worker_id!==ctx.worker_id||x.year!==year||!Array.isArray(x.access_periods))throw {code:"CONFLICT"};
        if(!Array.isArray(docs.documents)||!Array.isArray(plan.events)||plan.events.some(e=>e.current?.worker_id!==ctx.worker_id))throw {code:"CONFLICT"};
        if(!await allowPeriods("read_document",docs.access_periods,id,signal)||!await allowPeriods("read_admin",plan.access_periods,id,signal))throw {code:"DENIED"};
        renderDocs(docs,plan,message);
      }catch(e){if(isLive(id,signal)){if(e?.code==="DENIED"||e?.name==="Denied")deny();else output.replaceChildren(cap(fail(e)))}}
    }
    async function show(doc,box){
      if(disposed||busy)return;
      const [id,signal]=newRun();box.replaceChildren(cap("Recuperando documento…"));
      try{
        const periods=[...new Set(doc.intervals.flatMap(([a,b])=>{const out=[];let y=+a.slice(0,4),m=+a.slice(5,7);const ey=+b.slice(0,4),em=+b.slice(5,7);
          while(y<ey||(y===ey&&m<=em)){out.push(`${y}-${String(m).padStart(2,"0")}`);m++;if(m>12){m=1;y++}}return out}))];
        if(!await allowPeriods("read_document",periods,id,signal))throw {code:"DENIED"};
        const f=await ports.query("fetch_vacation_document",{worker:ctx.worker_id,document_id:doc.document_id},{context:ctx,signal});
        if(!isLive(id,signal))return;
        if(!f||f.schema!=="VISURA-415-ADMIN-LAB-1"||f.worker_id!==ctx.worker_id||f.document_id!==doc.document_id||f.sha256!==doc.sha256||typeof f.content_base64!=="string")throw {code:"CONFLICT"};
        const bytes=Uint8Array.from(atob(f.content_base64),c=>c.charCodeAt(0));
        const digest=hex(await globalThis.crypto.subtle.digest("SHA-256",bytes));
        if(!isLive(id,signal))return;
        if(digest!==f.sha256||bytes.length!==f.size)throw {code:"CONFLICT"};        // integridad verificada en cliente
        if(!await allowPeriods("read_document",periods,id,signal))throw {code:"DENIED"};
        // Solo en memoria de esta vista: sin URL, descarga persistente ni caché.
        const pre=el("pre","vl-doc",new TextDecoder("utf-8").decode(bytes));
        box.replaceChildren(cap("Integridad verificada · SHA256 "+f.sha256),pre);
      }catch(e){if(isLive(id,signal)){if(e?.code==="DENIED"||e?.name==="Denied")deny();else box.replaceChildren(cap(fail(e)))}}
    }
    function eventPicker(events,allowed){
      const box=el("fieldset","vl-stack"),checks=[];
      box.append(el("legend",null,"Eventos de vacaciones"));
      for(const e of events){
        const c=el("input");c.type="checkbox";c.value=e.event_id;
        const l=el("label",null,e.event_id+" · "+(vacStates[e.current.state]||e.current.state)+" · "+e.current.start+" → "+e.current.end);l.append(c);
        if(!allowed.includes(e.current.state))c.disabled=true;
        checks.push(c);box.append(l);
      }
      if(!events.length)box.append(cap("Sin eventos de vacaciones en "+year+"."));
      return [box,()=>checks.filter(c=>c.checked&&!c.disabled).map(c=>c.value)]
    }
    const allowedFor={COMMUNICATION:["PLANNED","CONFIRMED"],TAKEN_CERTIFICATE:["TAKEN"]};
    function renderDocs(docs,plan,message){
      const parts=[],lock=pendingAdmin!==null;
      if(message)parts.push(el("p","vl-alert",message));
      if(pendingAdmin)parts.push(el("p","vl-alert","Hay una operación con resultado incierto ("+pendingAdmin.values.operation_id+"). Concíliela antes de repetir."),
        btn("Conciliar operación",()=>adminCommand("reconcile_admin",{operation_id:pendingAdmin.values.operation_id},output,m=>open(m)),{primary:true,disabled:readOnly}));
      parts.push(cap(docs.note));
      const list=el("div","vl-list");
      for(const d of docs.documents){
        const det=el("details");
        det.append(el("summary",null,d.document_id+" · "+(docKinds[d.kind]||d.kind)+" · "+(docStates[d.state]||d.state)+(d.current?"":" · sustituido por "+d.superseded_by)));
        det.append(kv([["Periodos",d.intervals.map(([a,b])=>a+" → "+b).join(", ")],["Días naturales únicos",vtext(d.days)],
          ["Versiones fuente",d.sources.map(([e,v,st])=>e+"@"+v+" ("+(vacStates[st]||st)+")").join(", ")],["Emitido",d.issued_at+" · "+d.issued_by],
          ["Sustituye a",vtext(d.supersedes)],["SHA256",d.sha256],
          ["Entrega",d.delivery?d.delivery.at+" · "+d.delivery.evidence+" · "+d.delivery.actor:"Pendiente de evidencia (no se presume)"],
          ["Firma",d.signature?d.signature.at+" · "+d.signature.evidence+" · "+d.signature.actor:"Pendiente de evidencia (no se presume)"]]));
        const box=el("div","vl-stack");
        det.append(btn("Ver documento",()=>show(d,box),{ic:"file"}),box);
        if(!readOnly&&d.current){
          if(d.state==="ISSUED"){
            const [la,at]=field("Fecha y hora de entrega (ISO con zona)","text","",true);at.placeholder="2026-11-14T12:00:00+01:00";
            det.append(actionForm("Registrar entrega de "+d.document_id,[la,cap("Constancia de evidencia aportada; no es envío.")],"Registrar entrega",(m,ev)=>{
              if(!isoMoment.test(at.value)){warn("Indique fecha y hora ISO con zona horaria.");return}
              run("record_document_delivery",{document_id:d.document_id,delivered_at:at.value,expected_version:d.version,reason:m,evidence:ev})},lock));
          }
          if(d.state==="DELIVERED"){
            const [ls,st]=field("Fecha y hora de firma (ISO con zona)","text","",true);st.placeholder="2026-11-14T12:00:00+01:00";
            det.append(actionForm("Registrar firma de "+d.document_id,[ls,cap("Constancia de evidencia aportada; no es firma electrónica ni identidad certificada.")],"Registrar firma",(m,ev)=>{
              if(!isoMoment.test(st.value)){warn("Indique fecha y hora ISO con zona horaria.");return}
              run("record_document_signature",{document_id:d.document_id,signed_at:st.value,expected_version:d.version,reason:m,evidence:ev})},lock));
          }
          const [pick,selected]=eventPicker(plan.events,allowedFor[d.kind]);
          const [lid,nid]=field("Identificador del documento nuevo","text","",true);nid.pattern="[A-Za-z0-9_.:\\-]{1,40}";
          det.append(actionForm("Nueva versión de "+d.document_id,[pick,lid,cap("El documento emitido no se modifica: la nueva versión lo sustituye y ambos se conservan.")],"Emitir nueva versión",(m,ev)=>{
            const ids=selected();
            if(!ids.length){warn("Seleccione al menos un evento válido para este tipo de documento.");return}
            if(!/^[A-Za-z0-9_.:-]{1,40}$/.test(nid.value)){warn("Identificador no válido.");return}
            run("issue_vacation_document",{year,kind:d.kind,event_ids:ids,document_id:nid.value,supersedes:d.document_id,expected_version:0,reason:m,evidence:ev})},lock));
        }
        list.append(det);
      }
      if(!docs.documents.length)list.append(cap("Sin documentos emitidos en "+year+". No equivale a entregado ni a cero días."));
      parts.push(card("Documentos "+year,list));
      if(!readOnly){
        const [lk,kind]=choices("Tipo de documento",[["COMMUNICATION",docKinds.COMMUNICATION],["TAKEN_CERTIFICATE",docKinds.TAKEN_CERTIFICATE]]);
        const pickers={};let current=null;
        const holder=el("div","vl-stack");
        const setKind=()=>{if(!pickers[kind.value])pickers[kind.value]=eventPicker(plan.events,allowedFor[kind.value]);current=pickers[kind.value];holder.replaceChildren(current[0])};
        kind.addEventListener("change",setKind);setKind();
        const [lid,did]=field("Identificador del documento","text","",true);did.pattern="[A-Za-z0-9_.:\\-]{1,40}";
        const previewBox=el("div","vl-stack");
        const preview=btn("Vista previa",async()=>{
          if(disposed||busy)return;const ids=current[1]();
          if(!ids.length){warn("Seleccione al menos un evento válido para este tipo de documento.");return}
          const [id,signal]=newRun();previewBox.replaceChildren(cap("Preparando vista previa…"));
          try{
            if(!await allowYear("vacation_document",worker,year,id,signal))throw {code:"DENIED"};
            const p=await ports.query("vacation_document_preview",{worker:ctx.worker_id,year,kind:kind.value,event_ids:ids},{context:ctx,signal});
            if(!isLive(id,signal))return;
            if(!p||p.schema!=="VISURA-415-ADMIN-LAB-1"||p.worker_id!==ctx.worker_id||p.state!=="PREVIEW"||p.kind!==kind.value)throw {code:"CONFLICT"};
            if(!await allowPeriods("vacation_document",p.access_periods,id,signal))throw {code:"DENIED"};
            previewBox.replaceChildren(cap("Vista previa sin efecto: no emite, no entrega ni firma · "+p.days+" días naturales únicos"),el("pre","vl-doc",p.content));
          }catch(e){if(isLive(id,signal)){if(e?.code==="DENIED"||e?.name==="Denied")deny();else previewBox.replaceChildren(cap(fail(e)))}}
        },{ic:"file",disabled:lock});
        parts.push(actionForm("Emitir documento de vacaciones",[lk,holder,lid,preview,previewBox,cap("Un justificante solo admite vacaciones con disfrute acreditado; una fecha pasada no basta.")],"Emitir documento",(m,ev)=>{
          const ids=current[1]();
          if(!ids.length){warn("Seleccione al menos un evento válido para este tipo de documento.");return}
          if(!/^[A-Za-z0-9_.:-]{1,40}$/.test(did.value)){warn("Identificador no válido.");return}
          run("issue_vacation_document",{year,kind:kind.value,event_ids:ids,document_id:did.value,supersedes:null,expected_version:0,reason:m,evidence:ev})},lock));
      }else parts.push(cap("Vista de solo lectura: no se pueden emitir ni registrar entregas o firmas."));
      output.replaceChildren(...parts);
    }
    return card("Documentos de vacaciones · "+year,cap("Comunicación de programados y justificante de disfrutados. Independiente de nómina."),
      btn("Abrir documentos de vacaciones",()=>open(notice&&pendingAdmin?notice:""),{ic:"file"}),output);
  }
  function renderWorker(v){
    const e=v.employment,b=v.vacation_balance;
    const emp=card("Ficha del trabajador",kv([["Identidad laboral",v.worker_id],["Vigencia",ast(v.employment_state)],["Alta",vtext(e?.start)],["Baja",e?.end_known?(e.end||"Sin baja acreditada"): "Pendiente de acreditar"],["Versión",vtext(e?.version)],["Evidencia",vtext(e?.evidence)]]));
    const balance=card("Vacaciones · ejercicio "+v.year,kv([["Derecho suministrado (días)",vtext(b?.right_days)],["Disfrutadas acreditadas",vtext(b?.taken_days)],["Programadas",vtext(b?.planned_days)],["Pendientes",vtext(b?.pending_days)],["Arrastre de ejercicio anterior",vtext(b?.carry_in_days)],["Arrastre al siguiente",vtext(b?.carry_out_days)],["Fecha de corte",vtext(b?.cutoff)],["Evidencia",vtext(b?.evidence)]]),cap("Saldo suministrado de referencia, separado del cálculo autorizado. Sin caducidad ni prioridad de consumo automática."));
    const groups=el("div","vl-list");for(const g of v.vacation_periods)groups.append(row(tag(ast(g.state),g.state==="REVIEW"),cap(g.start+" → "+g.end+" · "+g.calendar_days+" días naturales")));
    if(!v.vacation_periods.length)groups.append(cap("No hay intervalos aportados. No acredita saldo cero."));
    const docs=el("div","vl-list");
    for(const d of v.vacation_documents){
      const det=el("details");det.append(el("summary",null,d.document_id+" · v"+d.version+" · "+ast(d.state)),
        kv([["Periodo",d.start+" → "+d.end],["Días naturales",d.calendar_days],["Emisión",d.issued_at],["Evidencia",d.evidence],["Entrega",vtext(d.delivery_at)],["Evidencia entrega",vtext(d.delivery_evidence)],["Firma",vtext(d.signature_at)],["Evidencia firma",vtext(d.signature_evidence)]]),
        cap("Plantilla justificante ficticio · sin firma ni envío real. El estado administrativo no acredita disfrute."));docs.append(det)
    }
    const months=el("div","vl-list");for(const m of v.months){
      const d=el("details");d.append(el("summary",null,m.period+" · "+say(m.state)),kv([["Extras netas",(m.quantities?.display?.net_extra??m.quantities?.reported.net_extra.h_min)??"Pendiente de acreditar"],["Nocturnidad",(m.quantities?.display?.night??m.quantities?.reported.night.h_min)??"Pendiente de acreditar"],["Festivo",(m.quantities?.display?.holiday??m.quantities?.reported.holiday.h_min)??"Pendiente de acreditar"]]));months.append(d)
    }
    const selected=card("Mes seleccionado",cap(v.selected_month?say(v.selected_month.quantity_state):"No disponible"),kv(v.selected_month?.quantities?Object.entries(v.selected_month.quantities.reported).map(([k,q])=>[({net_extra:"Extras netas",night:"Nocturnidad",holiday:"Festivo"})[k],(v.selected_month.quantities.display?.[k]??q.h_min)+" h:min exacto"]):[]));
    const annual=card("Resumen anual · solo cierres acreditados",cap(v.closed_months+" de 12 meses congelados · "+(v.annual_complete?"Completo":"Parcial; no total definitivo")),
      kv(Object.entries(v.annual_closed_only||{}).map(([k,q])=>[quantityLabels[k]||k,qtext(q)])),cap("No se suman aperturas ni remanentes repetidos. El resumen interno se presenta desde la suma exacta; no sustituye cifras mensuales comunicadas."));
    const absences=el("div","vl-list");for(const a of v.absence_events||[])absences.append(row(tag(ast(a.state)),cap(alabel(a.kind)+" · "+a.start+" → "+a.end+" · "+a.evidence)));
    body.replaceChildren(emp,adminCard(v),vacationPlanCard(v.year),vacationDocsCard(v.year),balance,vacationPolicyCard(v),teamCard("vacation_team","Vacaciones de plantilla","calendar"),teamCard("annual_team","Resumen anual de plantilla","read_close"),card("Periodos de vacaciones",groups),card("Ausencias y permisos suministrados",absences),card("Documentación de vacaciones",docs,cap("Historial suministrado; sin efectos administrativos reales.")),selected,annual,card("Histórico por mes",months));
  }
  const quantityLabels={programmed_us:"Prevista",worked_us:"Trabajo",ordinary_us:"Ordinarias",covered_us:"Cubiertas",nonrecoverable_us:"No recuperables",new_deficit_us:"Déficit nuevo",opening_us:"Apertura",total_deficit_us:"Déficit total",gross_extra_us:"Extras brutas",compensated_extra_us:"Extras compensadas",net_extra_us:"Extras netas",remaining_deficit_us:"Déficit remanente",night_us:"Nocturnidad",holiday_us:"Festivo"};
  function renderLiquidation(v){
    const details=card("Liquidación del periodo",row(tag(say(v.close_state)),tag(say(v.quantity_state),v.quantities===null)),
       kv(Object.entries(v.detail||{}).map(([k,q])=>[quantityLabels[k]||k,qtext(q)])),cap(v.detail?"Exactos y comunicados del dominio. No se recalcula en la vista.":"Pendiente de acreditar. No hay total definitivo."));
    for(const i of v.quantities?.informative||[])details.append(cap(i.reason+" · "+i.treatment));
    const pdf=card("Documento privado",cap(v.document?`${v.document.kind} · ${v.document.reference} · v${v.document.version}`:"Sin documento autorizado en esta proyección."));
    if(v.document){pdf.append(cap("SHA256 "+v.document.sha256));
      if(typeof onDocument==="function"&&!readOnly)pdf.append(btn("Consultar PDF privado",async()=>{
        if(disposed||busy)return;const [id,signal]=newRun();
        try{if(!await allow("read_close",[worker,"roster"],id,signal))throw {code:"DENIED"};
          const d=await ports.query("liquidation_document",{...baseArgs,expected:v.document.version},{context:ctx,signal});
          if(!await allow("read_close",[worker,"roster"],id,signal))throw {code:"DENIED"};
          if(!isLive(id,signal)||d.sha256!==v.document.sha256||d.version!==v.document.version)throw {code:"CONFLICT"};
          onDocument(d,{context:ctx,signal});
        }catch(e){if(isLive(id,signal)){if(e?.code==="DENIED"||e?.name==="Denied")deny();else status.textContent=fail(e)}}
      },{ic:"file"}))}
    const actions=card("Operaciones exclusivamente simuladas",cap("Preparación no equivale a envío. ACK incierto exige conciliación; pago individual separado."));
    if(!readOnly){
      const frozen=v.close_state==="SENT"||v.close_state==="AWAITING_CONFIRMATION";
      const [lr,ref]=field("Referencia de preparación","text");
      const prep=el("form","vl-form");prep.append(lr,btn("Preparar liquidación",null,{type:"submit",disabled:frozen||v.quantities===null,primary:true}));
      prep.addEventListener("submit",e=>{e.preventDefault();if(prep.reportValidity())command("prepare_liquidation","prepare_close",[worker,"roster"],()=>({...baseArgs,expected:v.version,reference:ref.value}))});
      actions.append(prep);
      if(v.close_state==="PRELIMINARY")actions.append(actionForm("Aprobación",[ ],"Aprobar candidato",(m,e)=>command("approve_liquidation","approve_close",[worker,"roster"],()=>({...baseArgs,expected:v.version,reason:m,evidence:e}))));
      if(v.close_state==="APPROVED"&&v.document){
        const [lo,op]=field("ID de intento simulado","text");const fm=el("form","vl-form");fm.append(lo,btn("Simular envío",null,{type:"submit"}));
        fm.addEventListener("submit",e=>{e.preventDefault();if(fm.reportValidity())command("send_liquidation_simulated","send_close",[worker,"roster"],()=>({...baseArgs,expected:v.version,operation_id:op.value}))});actions.append(fm)
      }
      if(v.close_state==="AWAITING_CONFIRMATION"&&v.document?.operation_id)actions.append(btn("Conciliar intento",()=>command("reconcile_liquidation","reconcile_close",[worker,"roster"],()=>({...baseArgs,operation_id:v.document.operation_id}))));
      if(v.close_state==="SENT"&&v.payment?.status==="PENDING_SIMULATED_CONFIRMATION"){
        const [lo,op]=field("ID confirmación individual","text"),[le,e]=field("Evidencia FICT-","text");const fm=el("form","vl-form");
        fm.append(lo,le,btn("Confirmar pago simulado",null,{type:"submit"}));
        fm.addEventListener("submit",ev=>{ev.preventDefault();if(fm.reportValidity())command("confirm_payment_simulated","confirm_payment",[worker],()=>({...baseArgs,closure_id:v.payment.closure_id,expected:v.version,operation_id:op.value,evidence:e.value}))});actions.append(fm)
      }
    }
    const carry=card("Arrastre ordinario al siguiente mes",cap(v.carry?(v.carry.status==="LINKED"?"Vínculo acreditado":"Pendiente de vincular")+" · "+v.carry.target_period:"No disponible"),cap(v.carry?qtext(v.carry.amount):"Sin saldo inferido."));
    if(!readOnly&&v.carry?.status==="PENDING_LINK"){
      const [lo,op]=field("ID vínculo de arrastre","text"),[le,e]=field("Evidencia FICT-","text");const fm=el("form","vl-form");
      fm.append(lo,le,btn("Vincular déficit acreditado",null,{type:"submit"}));
      fm.addEventListener("submit",async ev=>{ev.preventDefault();if(!fm.reportValidity())return;
        const id=serial,signal=ctrl.signal;
        if(!isLive(id,signal)||await authorize({context:ctx,operation:"link_carry",period:v.carry.target_period,resource:worker,signal})!==true){if(isLive(id,signal))deny();return}
        if(isLive(id,signal))command("link_carry","link_carry",[worker],()=>({...baseArgs,closure_id:v.carry.closure_id,expected:v.version,operation_id:op.value,evidence:e.value,target:v.carry.target_period}))
      });carry.append(fm)
    }
    body.replaceChildren(details,pdf,carry,card("Pago individual",cap(v.payment?say(v.payment.status):"Sin confirmación accesible.")),actions)
  }
  function render(v){({inicio:renderHome,fichajes:renderFichajes,calendario:renderCalendar,trabajadores:renderWorker,liquidaciones:renderLiquidation})[view](v)}
  root=el("section");root.setAttribute("data-visura-labor","");root.setAttribute("aria-label","Control horario · "+view);
  const header=el("div","vl-header"),title=el("div","vl-stack");
  title.append(el("div","vl-eyebrow","VISURA / OPERACIONES · LAB"),el("h2",null,"Control horario · "+({inicio:"Inicio",fichajes:"Fichajes",calendario:"Calendario",trabajadores:"Trabajadores",liquidaciones:"Liquidaciones"})[view]),cap(ctx.period+" · "+ctx.worker_id+" · datos ficticios"));
  header.append(title,btn("Actualizar",()=>load(),{ic:"refresh"}));
  root.append(header,status,body);container.replaceChildren(root);void load();
  return function unmount(){disposed=true;serial++;if(ctrl)ctrl.abort();projection=null;pendingImport=null;pendingAdmin=null;notice="";busy=false;body.replaceChildren();if(root){root.replaceChildren();container.replaceChildren();root=null}};
}
