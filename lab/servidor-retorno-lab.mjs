/** VISURA PREPARA 15/16 — NO PRODUCCIÓN. SOLO loopback, datos sintéticos.
 * Ejemplo: VISURA_RETORNO_LAB_ALLOW=SOLO_FICTICIOS node lab/servidor-retorno-lab.mjs 4178
 * No hay integración con Supabase, BC, INVENTA, stock ni repositorios.
 */
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {crearCoordinadorRetornoLab} from '../src/retorno-multiusuario-lab.mjs';
import {loads,actors} from './retorno-fixtures.mjs';
if(process.env.VISURA_RETORNO_LAB_ALLOW!=='SOLO_FICTICIOS')throw Error('Activación LAB explícita requerida');
const port=Number(process.argv[2]||4178);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Puerto LAB inválido');
const here=dirname(fileURLToPath(import.meta.url));
const folder=process.env.VISURA_RETORNO_LAB_DIR||join(tmpdir(),'visura-retorno-lab-20261203');
if(process.env.VISURA_RETORNO_LAB_DIR && !resolve(folder).startsWith(join(tmpdir(),'visura-retorno-qa-')))
  throw Error('Carpeta de ensayo no autorizada; debe ser efímera y estar bajo /tmp/visura-retorno-qa-*');
const service=crearCoordinadorRetornoLab({fixtures:loads,actors,folder});
const allowedHost=`127.0.0.1:${port}`;
const sever=createServer(async(req,res)=>{
 const deny=(status,reason)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify({error:reason}));};
 if(req.headers.host!==allowedHost)return deny(403,'Host exclusivo LAB');
 const pathname=new URL(req.url,`http://${allowedHost}`).pathname;
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'",'X-Frame-Options':'DENY'};
 if(req.method==='GET'&&(pathname==='/'||pathname==='/app.js'||pathname==='/app.css')){
   const fname=pathname==='/'?'retorno-lab.html':pathname.substring(1);
   const type=fname.endsWith('.html')?'text/html':fname.endsWith('.css')?'text/css':'text/javascript';
   try{const content=await readFile(join(here,fname));res.writeHead(200,{...headers,'Content-Type':type+'; charset=utf-8'});return res.end(content);}catch{return deny(404,'LAB inexistente');}
 }
 try{
   if(req.method==='GET'&&pathname==='/api/report'){
     const u=new URL(req.url,`http://${allowedHost}`);
     const data=await service.report({actorId:u.searchParams.get('actorId'),warehouse:u.searchParams.get('warehouse')});
     res.writeHead(200,{...headers,'Content-Type':'application/json'});return res.end(JSON.stringify(data));
   }
   if(req.method==='GET'&&pathname==='/api/case'){
     const u=new URL(req.url,`http://${allowedHost}`);
     const data=await service.snapshot({actorId:u.searchParams.get('actorId'),warehouse:u.searchParams.get('warehouse'),loadId:u.searchParams.get('loadId')});
     res.writeHead(200,{...headers,'Content-Type':'application/json'});return res.end(JSON.stringify(data));
   }
   if(req.method==='GET'&&pathname==='/api/csv'){
     const u=new URL(req.url,`http://${allowedHost}`);
     const data=await service.exportCsv({actorId:u.searchParams.get('actorId'),warehouse:u.searchParams.get('warehouse')});
     res.writeHead(200,{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="visura_retorno_ficticio.csv"'});return res.end(data);
   }
   if(req.method==='GET'&&pathname==='/api/evidence'){
     const u=new URL(req.url,`http://${allowedHost}`);
     const data=await service.exportCase({actorId:u.searchParams.get('actorId'),warehouse:u.searchParams.get('warehouse'),loadId:u.searchParams.get('loadId')});
     res.writeHead(200,{...headers,'Content-Type':'application/json','Content-Disposition':'attachment; filename="visura_retorno_ficticio.json"'});return res.end(JSON.stringify(data,null,2));
   }
   if(req.method==='POST'&&pathname==='/api/command'){
     if(req.headers.origin!==`http://${allowedHost}`||req.headers['content-type']!=='application/json')return deny(403,'Origen o tipo de contenido rechazado');
     let body='';for await(const chunk of req){body+=chunk;if(body.length>10000)return deny(413,'Comando demasiado grande');}
     const command=JSON.parse(body),data=await service.operate(command);
     res.writeHead(200,{...headers,'Content-Type':'application/json'});return res.end(JSON.stringify(data));
   }
   return deny(405,'Acción no permitida');
 }catch(e){return deny(400,String(e.message||e).slice(0,200));}
});
sever.listen(port,'127.0.0.1',()=>console.log(`VISURA RETORNO LAB FICTICIO - http://${allowedHost}/ - NO PRODUCCIÓN`));
