import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawn} from 'node:child_process';
import {crearCoordinadorRetornoLab} from '../src/retorno-multiusuario-lab.mjs';
import {loads,actors} from '../lab/retorno-fixtures.mjs';
const folder=await mkdtemp(join(tmpdir(),'visura-lab-multiprocess-'));
const script=`import {crearCoordinadorRetornoLab} from './src/retorno-multiusuario-lab.mjs';
import {loads,actors} from './lab/retorno-fixtures.mjs';
const s=crearCoordinadorRetornoLab({fixtures:loads,actors,folder:process.env.QA_FOLDER});
try{await s.operate({kind:'OPEN',actorId:'recepcion-cor',warehouse:'COR_01_COR',sourceWarehouse:'COR_01_COR',deliveryDestination:'CORUNA',loadId:'LAB-COR-001',actionId:process.env.QA_ACTION});console.log('PASS_COMMIT',process.pid);}catch(e){console.error('RECHAZO_CONCURRENCIA',process.pid,String(e.message));process.exitCode=2;}`;
const run=id=>new Promise((resolvePromise,reject)=>{
 const p=spawn('node',['--input-type=module','-e',script],{cwd:resolve(import.meta.dirname,'..'),env:{...process.env,QA_FOLDER:folder,QA_ACTION:id}});
 let output='';p.stdout.on('data',x=>output+=x.toString());p.stderr.on('data',x=>output+=x.toString());
 p.on('error',reject);p.on('close',code=>resolvePromise({code,pid:p.pid,output}));
});
try{
 const [a,b]=await Promise.all([run('multi-A'),run('multi-B')]);
 const s=crearCoordinadorRetornoLab({fixtures:loads,actors,folder});
 const snap=await s.snapshot({actorId:'administracion',warehouse:'COR_01_COR',loadId:'LAB-COR-001'});
 const audit=await s.readAudit({actorId:'administracion',warehouse:'COR_01_COR'});
 if(a.pid===b.pid||[a,b].filter(x=>x.code===0).length!==1||audit.length!==1||snap.record?.status!=='DRAFT')throw Error('Concurrencia de procesos no acreditada');
 console.log(JSON.stringify({processes:[{pid:a.pid,status:a.code},{pid:b.pid,status:b.code}],records:1,audit:1,status:'PASS_DOS_PROCESOS_DISTINTOS'},null,2));
}finally{await rm(folder,{recursive:true,force:true});}
