import os,time
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME'))
 t=b.new_page()
 t.set_default_timeout(3000)
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto(Path('index.html').resolve().as_uri())
 assert t.locator('.entry').count()==30
 assert '4.10×' in t.locator('.entry').first.inner_text()
 for width in [320,390,768,1100,1440]:
  t.set_viewport_size({'width':width,'height':840})
  assert t.evaluate('document.body.scrollWidth')<=width
  t.click('.sky')
  assert t.locator('.airport').count()==8
  assert t.evaluate('document.body.scrollWidth')<=width
  t.click('#discover')
 t.click('[data-save=DBI]')
 t.click('#saved')
 assert t.locator('.entry').count()==1
 t.click('#discover')
 t.click('[data-modehome="Quiet moves"]')
 assert 'DFIN' in t.inner_text('#leaders')
 t.click('[data-modehome=Losers]')
 assert 'RGR' in t.locator('.entry').first.inner_text()
 t.fill('#findStock','JACK')
 t.click('.entry .stockRow')
 assert '$14.13' in t.inner_text('#scenarios')
 t.click('#discover')
 t.route('https://finnhub.io/**',lambda route:route.fulfill(json={'c':5,'pc':4,'t':int(time.time())},headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}))
 t.click('.homeTools button')
 t.fill('#bulkKey','test')
 t.click('#bulkStart')
 t.wait_for_function("document.querySelector('.entry').innerText.includes('$5.00*')")
 t.click('#bulkStop')
 assert not errors,errors
 print('Dashboard checks passed')
