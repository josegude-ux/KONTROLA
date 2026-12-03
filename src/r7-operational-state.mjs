// Read-only projection of CONTROLA checklist evidence; no server or storage writes.
export function operationalState(load,review,signature){
 const generated=!!(load?.pdfHash&&load.listadoGeneradoAt&&load.listadoGeneradoHash===load.pdfHash);
 const base=generated?'generated':'pending';
 if(!review)return {state:base,control:'unknown'};
 if(!load?.pdfHash||review.loadId!==load.id||review.sourceSignature!==signature)return {state:base,control:'stale'};
 if(!Array.isArray(load.products)||!load.products.length||load.verified!==true)return {state:base,control:'unknown'};
 const marks=load.products.map((_,i)=>review.lines?.[i]?.status);
 const checked=marks.filter(x=>x==='ok'||x==='incident').length;
 const incidents=marks.filter(x=>x==='incident').length;
 if(incidents)return {state:'incident',control:'incident',checked,incidents};
 if(review.closedAt&&checked===marks.length)return {state:'closed',control:'closed',checked,incidents};
 if(checked)return {state:'review',control:'review',checked,incidents};
 return {state:base,control:'pending',checked,incidents};
}
