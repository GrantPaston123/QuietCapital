from playwright.sync_api import sync_playwright
from pathlib import Path
import os,json
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME'))
 t=b.new_page(viewport={'width':1290,'height':800},device_scale_factor=.72)
 t.set_default_timeout(3500)
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto(Path('index.html').resolve().as_uri())
 t.click('#researchBtn')
 def tab(k):t.locator('.deskNav [data-mode='+k+']').click()
 def body():return t.inner_text('#desk')
 t.select_option('#instant','1701758')
 assert '$61,503' in body() and '3 direct lead filers' in body(),body()
 t.locator('#desk').scroll_into_view_if_needed()
 t.locator('#desk').screenshot(path='/tmp/desk.png')
 tab('owners');assert 'Nelson' in body() and 'Farag' in body()
 tab('buzz');assert 'ApeWisdom' in body()
 tab('news');assert 'SilverCape' in body() and 'Nasdaq' in body(),body()
 t.locator('#desk [data-go=PETS]').first.click()
 tab('overview');assert '$1.50' in body()
 t.select_option('#instant','30697')
 assert 'Rejected' in body()
 tab('analysts');assert '$7.91' in body()
 tab('air')
 rows=[dict(organization='Test organization',ticker='WEN',month='2025-0'+str(i),count=i) for i in range(1,8)]
 def upload(rows):
  t.set_input_files('#airfile',dict(name='monthly.json',mimeType='application/json',buffer=json.dumps(rows).encode()))
 upload(rows);t.wait_for_function("document.querySelector('#desk').innerText.includes('2.0×')")
 upload(rows[:2]);t.wait_for_function("document.querySelector('#airNote').innerText.includes('Check')")
 for w in (320,375,780,1280):
  t.set_viewport_size({'width':w,'height':800})
  for k in ('air','buzz','news','analysts','owners','overview'):
   tab(k)
   assert t.evaluate('document.body.scrollWidth')<=w,(w,k)
 t.route('https://raw.githubusercontent.com/**',lambda route:route.abort())
 t.click('#checkSignals')
 t.wait_for_function("document.querySelector('#desk').innerText.includes('unavailable')")
 assert 'Rejected' in body()
 assert not errors,errors
 print('Signal checks passed')
