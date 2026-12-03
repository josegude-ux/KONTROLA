import os,subprocess,time,asyncio,json,sys
from pathlib import Path
from playwright.async_api import async_playwright
root=Path(__file__).resolve().parents[1]
proc=subprocess.Popen(['node','lab/servidor-retorno-lab.mjs','4179'],cwd=root,env={**os.environ,'VISURA_RETORNO_LAB_ALLOW':'SOLO_FICTICIOS'},stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
async def main():
  async with async_playwright() as p:
    browser=await p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
    report=[]
    for width,height,label in [(428,926,'iphone'),(768,1024,'tablet'),(1366,768,'desktop')]:
      context=await browser.new_context(viewport={'width':width,'height':height},is_mobile=(label=='iphone'),has_touch=(label=='iphone'))
      page=await context.new_page()
      errors=[]
      page.on('pageerror',lambda e: errors.append(str(e)))
      await page.goto('http://127.0.0.1:4179/',wait_until='networkidle',timeout=20000)
      await page.locator('#load option').first.wait_for()
      assert await page.locator('h1').inner_text()=='Incidencias al regreso del reparto'
      assert await page.locator('#load option').count()==1
      docw=await page.evaluate('document.documentElement.scrollWidth');vieww=await page.evaluate('window.innerWidth')
      assert docw<=vieww+1,(docw,vieww)
      await page.screenshot(path=str(root/'docs'/f'retorno_{label}.png'),full_page=True)
      report.append({'profile':label,'viewport':[width,height],'horizontalOverflow':docw>vieww+1,'errors':errors})
      assert not errors,errors
      await context.close()
    await browser.close()
    print(json.dumps(report,ensure_ascii=False))
try:
  import urllib.request
  for _ in range(50):
    try:
      urllib.request.urlopen('http://127.0.0.1:4179/',timeout=0.5).close();break
    except Exception:time.sleep(.12)
  asyncio.run(main())
finally:
  proc.terminate()
  try:proc.wait(timeout=5)
  except subprocess.TimeoutExpired:proc.kill()
