// Cotejo del Excel «Panel de cargas» del ERP con las cargas de VISURA PREPARA.
// Lee el .xlsx en el propio aparato (sin enviarlo a ningún sitio), saca los números de carga
// LPxx-xxxxx y dice cuáles faltan por meter en VISURA y cuáles faltan por imprimir.
const CODE=/^LP[0-9]{2}-[0-9]{4,6}$/;

// ---------- Lectura del .xlsx (zip + XML) ----------
function u16(b,o){return b[o]|(b[o+1]<<8);}
function u32(b,o){return (b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24))>>>0;}
async function inflarRaw(datos){
 if(typeof DecompressionStream!=="function")throw Error("Este navegador no puede abrir archivos Excel. Actualiza el navegador.");
 const ds=new DecompressionStream("deflate-raw");
 const salida=new Blob([datos]).stream().pipeThrough(ds);
 return new Uint8Array(await new Response(salida).arrayBuffer());
}
// Devuelve un mapa nombre → función que da el contenido de ese archivo del zip como texto.
export async function leerZip(bytes){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 let fin=-1;
 for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--){if(u32(b,i)===0x06054b50){fin=i;break;}}
 if(fin<0)throw Error("El archivo no es un Excel (.xlsx) válido.");
 const total=u16(b,fin+10);let p=u32(b,fin+16);
 const archivos=new Map();
 const dec=new TextDecoder("utf-8");
 for(let k=0;k<total;k++){
  if(u32(b,p)!==0x02014b50)throw Error("El Excel está dañado.");
  const metodo=u16(b,p+10),comprimido=u32(b,p+20),nLen=u16(b,p+28),eLen=u16(b,p+30),cLen=u16(b,p+32),local=u32(b,p+42);
  const nombre=dec.decode(b.subarray(p+46,p+46+nLen));
  archivos.set(nombre,async()=>{
   if(u32(b,local)!==0x04034b50)throw Error("El Excel está dañado.");
   const ini=local+30+u16(b,local+26)+u16(b,local+28);
   const datos=b.subarray(ini,ini+comprimido);
   if(metodo===0)return dec.decode(datos);
   if(metodo===8)return dec.decode(await inflarRaw(datos));
   throw Error("Formato de compresión del Excel no admitido.");
  });
  p+=46+nLen+eLen+cLen;
 }
 return archivos;
}
const ENT={amp:"&",lt:"<",gt:">",quot:'"',apos:"'"};
function textoXml(s){return String(s).replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi,(m,e)=>e[0]==="#"?String.fromCodePoint(e[1]==="x"||e[1]==="X"?parseInt(e.slice(2),16):parseInt(e.slice(1),10)):(ENT[e]??m));}
// Texto de todos los <t> de un trozo de XML (vale para cadenas con formato).
function textos(xml){let out="";for(const m of xml.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g))out+=textoXml(m[1]);return out;}
function columna(ref){let n=0;for(const c of String(ref).replace(/[0-9]/g,""))n=n*26+(c.charCodeAt(0)-64);return n-1;}
// Filas de la primera hoja: array de arrays de valores (texto o número).
export async function leerFilasXlsx(bytes){
 const zip=await leerZip(bytes);
 const compartidas=[];
 if(zip.has("xl/sharedStrings.xml")){
  const xml=await zip.get("xl/sharedStrings.xml")();
  for(const m of xml.matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g))compartidas.push(textos(m[1]));
 }
 let hoja="xl/worksheets/sheet1.xml";
 if(!zip.has(hoja))hoja=[...zip.keys()].filter(n=>/^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort()[0];
 if(!hoja)throw Error("El Excel no tiene ninguna hoja.");
 const xml=await zip.get(hoja)();
 const filas=[];
 for(const fila of xml.matchAll(/<(?:\w+:)?row\b[^>]*>([\s\S]*?)<\/(?:\w+:)?row>/g)){
  const valores=[];let siguiente=0;
  for(const c of fila[1].matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)){
   const attrs=c[1],cuerpo=c[2]||"";
   const ref=/\br="([A-Z]+)[0-9]*"/.exec(attrs);
   const col=ref?columna(ref[1]):siguiente;siguiente=col+1;
   const tipo=(/\bt="([^"]*)"/.exec(attrs)||[])[1]||"n";
   const v=/<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/.exec(cuerpo);
   let valor="";
   if(tipo==="inlineStr")valor=textos(cuerpo);
   else if(tipo==="s")valor=v?compartidas[Number(v[1])]??"":"";
   else if(tipo==="str"||tipo==="e")valor=v?textoXml(v[1]):"";
   else if(tipo==="b")valor=v?v[1]==="1":"";
   else valor=v?Number(v[1]):"";
   valores[col]=valor;
  }
  filas.push(Array.from(valores,x=>x??""));
 }
 return filas;
}

// ---------- Cargas del Excel ----------
const norm=s=>String(s??"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const CABECERAS={
 codigo:["no carga","n carga","numero carga","nº carga"],
 repartidor:["nombre repartidor"],
 camion:["cod camion"],
 observaciones:["observaciones"],
 clientes:["n clientes","no clientes","numero de clientes"],
 peso:["total peso bruto"],
 estadoCarga:["estado carga automatica"],
 fecha:["fecha"]
};
function fechaExcel(v){
 if(typeof v==="number"&&v>20000&&v<80000){const d=new Date(Date.UTC(1899,11,30)+Math.round(v)*86400000);return d.toISOString().slice(0,10);}
 const m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(v||""));
 if(m)return m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0");
 return /^\d{4}-\d{2}-\d{2}/.test(String(v||""))?String(v).slice(0,10):"";
}
export function cargasDeFilas(filas){
 const idx=(Array.isArray(filas)?filas:[]).findIndex(f=>Array.isArray(f)&&f.some(c=>CABECERAS.codigo.includes(norm(c))));
 if(idx<0)throw Error("No encuentro la columna «No. carga» en el Excel. ¿Es el «Panel de cargas» del ERP?");
 const cab=filas[idx].map(norm),col={};
 for(const [k,nombres] of Object.entries(CABECERAS)){const i=cab.findIndex(c=>nombres.includes(c));if(i>=0)col[k]=i;}
 const out=[],vistos=new Set();
 for(const f of filas.slice(idx+1)){
  const codigo=String(f[col.codigo]??"").trim().toUpperCase();
  if(!CODE.test(codigo)||vistos.has(codigo))continue;
  vistos.add(codigo);
  const txt=k=>col[k]==null?"":String(f[col[k]]??"").trim();
  const num=k=>{const v=col[k]==null?NaN:Number(f[col[k]]);return Number.isFinite(v)?v:null;};
  out.push({codigo,repartidor:txt("repartidor"),camion:txt("camion"),observaciones:txt("observaciones"),
   clientes:num("clientes"),peso:num("peso"),estadoCarga:txt("estadoCarga"),fecha:col.fecha==null?"":fechaExcel(f[col.fecha])});
 }
 if(!out.length)throw Error("El Excel no tiene ningún número de carga LPxx-xxxxx.");
 return out;
}
export async function leerExcelPanelCargas(bytes){return cargasDeFilas(await leerFilasXlsx(bytes));}

// Aviso de la propia carga en el ERP que explica por qué puede faltar (no cambia el resultado).
export function avisoCarga(c){
 const obs=norm(c.observaciones);
 if(/\banular\b|\banulada\b/.test(obs))return "Marcada «ANULAR» en el ERP";
 if(norm(c.estadoCarga)==="abierta")return "Carga todavía abierta en el ERP";
 if(c.clientes===0)return "Sin clientes en el ERP";
 if(/^s ?51\b/.test(obs))return "Traspaso S.51";
 return "";
}

// enVisura: Set de códigos que VISURA ya tiene (este aparato o servidor).
// impresas: Map código → {veces, ultima_en}.
export function cotejarConVisura(cargasExcel,{enVisura=new Set(),impresas=new Map()}={}){
 const faltanMeter=[],faltanImprimir=[],impresasOk=[];
 for(const c of cargasExcel){
  const fila={...c,aviso:avisoCarga(c)};
  if(!enVisura.has(c.codigo))faltanMeter.push(fila);
  else if(!impresas.has(c.codigo))faltanImprimir.push(fila);
  else impresasOk.push({...fila,impresion:impresas.get(c.codigo)});
 }
 const enExcel=new Set(cargasExcel.map(c=>c.codigo));
 return {total:cargasExcel.length,faltanMeter,faltanImprimir,impresas:impresasOk,enExcel};
}
