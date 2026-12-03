import os,subprocess,time,json,urllib.request,urllib.error,shutil,tempfile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
# FICTICIOS exclusivamente; respaldo de /tmp se borra al salir.
folder=Path(tempfile.mkdtemp(prefix='visura-retorno-qa-'))
port=4183
process=subprocess.Popen(['node','lab/servidor-retorno-lab.mjs',str(port)],cwd=root,env={**os.environ,'VISURA_RETORNO_LAB_ALLOW':'SOLO_FICTICIOS','VISURA_RETORNO_LAB_DIR':str(folder)},stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
base=f'http://127.0.0.1:{port}'
def call(method,route,data=None,origin=True):
 h={'Content-Type':'application/json'}
 if origin:h['Origin']=base
 req=urllib.request.Request(base+route,data=json.dumps(data).encode() if data is not None else None,headers=h,method=method)
 try:
  with urllib.request.urlopen(req,timeout=4) as r:return r.status,r.read().decode()
 except urllib.error.HTTPError as e:return e.code,e.read().decode()
try:
 for _ in range(50):
  try:
   assert call('GET','/')[0]==200;break
  except Exception:time.sleep(.12)
 def command(kind,actor,action,**kw):
  return {'kind':kind,'actorId':actor,'warehouse':'COR_01_COR','sourceWarehouse':'COR_01_COR','deliveryDestination':'CORUNA','loadId':'LAB-COR-001','actionId':action,**kw}
 status,body=call('POST','/api/command',command('OPEN','recepcion-cor','HTTP-OPEN'))
 assert status==200,(status,body)
 issue={'kind':'WRONG_REFERENCE','originalLineId':'1','reportedActualSku':'LAB-OTRO','reportedActualQuantity':'10','reportedActualUnit':'CAJA','note':'simulado'}
 status,body=call('POST','/api/command',command('INCIDENT','recepcion-cor','HTTP-ISSUE',incident=issue));assert status==200,body
 status,body=call('POST','/api/command',command('CLOSE','recepcion-cor','HTTP-CLOSE'));assert status==200,body
 status,body=call('POST','/api/command',command('ADMIN_RESOLVE','recepcion-cor','HTTP-FORBIDDEN',incidentId='HTTP-ISSUE',decision='RESOLVED',note='motivo ficticio'));assert status==400,body
 status,body=call('POST','/api/command',command('ADMIN_RESOLVE','administracion','HTTP-RESOLVE',incidentId='HTTP-ISSUE',decision='RESOLVED',note='motivo ficticio'));assert status==200,body
 status,body=call('GET','/api/report?actorId=administracion&warehouse=COR_01_COR');r=json.loads(body);assert status==200 and r['totals']['adminPending']==0 and r['totals']['adminResolved']==1
 status,body=call('GET','/api/report?actorId=recepcion-cor&warehouse=COR_02_NAR');assert status==400,body
 status,body=call('GET','/api/evidence?actorId=administracion&warehouse=COR_01_COR&loadId=LAB-COR-001');data=json.loads(body);assert status==200 and len(data['sha256'])==64
 status,body=call('POST','/api/command',command('CLOSE','recepcion-cor','BAD-ORIGIN'),origin=False);assert status==403,body
 print(json.dumps({'httpLab':{'open':200,'incident':200,'physicalClose':200,'adminWrongRole':400,'administrativeResolution':200,'forbiddenWarehouse':400,'csrfNoOrigin':403,'reportPending':0,'reportResolved':1,'sha256Evidence':True},'result':'PASS'},ensure_ascii=False))
finally:
 process.terminate()
 try:process.wait(timeout=4)
 except subprocess.TimeoutExpired:process.kill()
 if folder.exists():shutil.rmtree(folder)
