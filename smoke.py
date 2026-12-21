from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 import os
 b=p.chromium.launch(executable_path=os.getenv('CHROME'))
 t=b.new_page()
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto(Path('index.html').resolve().as_uri())
 print(errors,t.locator('#summary').inner_text())
 assert t.locator('#list tr').count()==30
 t.click('#sample',timeout=2000)
 print(t.inner_text('#out'))
 assert '-2.65%' in t.inner_text('#out') and '24.1%' in t.inner_text('#out')
 t.click('#star');t.click('#watch')
 assert t.locator('#list tr').count()==1
 t.set_input_files('#file','snapshot.json')
 t.wait_for_function("document.querySelectorAll('#list tr').length===47")
 t.select_option('#band','micro')
 assert t.locator('#list tr').count()==8
 t.set_viewport_size({'width':375,'height':812})
 print(t.evaluate('document.body.scrollWidth'))
 assert t.evaluate('document.body.scrollWidth')<=375
 assert not errors,errors
 t.select_option('#band','all')
 t.select_option('#sort',label='90d filing rate')
 assert '1.63%' in t.locator('#list tr').first.inner_text()
 t.select_option('#filter','Ownership')
 t.fill('#q','JACK')
 t.locator('#list button').first.click()
 assert '1.70%' in t.inner_text('#detail')
 assert 'Financial context' in t.inner_text('#detail')
 t.route('https://raw.githubusercontent.com/**',lambda route:route.fulfill(path='snapshot.json',content_type='application/json',headers={'Access-Control-Allow-Origin':'*'}))
 t.click('#sync')
 t.wait_for_function("document.querySelector('#check').innerText.includes('checked repository')",timeout=3000)
 assert not errors,errors
 t.fill('#q','')
 t.select_option('#filter','')
 t.select_option('#sort',label='Volume surge')
 assert t.text_content('#flagTitle')=='Vol ×'
 assert 'prior sessions' in t.inner_text('#detail')
 assert not errors,errors
 t.click('[data-key=clear]')
 assert t.locator('#list button').count()>0
 t.click('#trade')
 t.click('#illustrate')
 print(t.inner_text('#result'))
 assert '20 shares' in t.inner_text('#result') and '33.33%' in t.inner_text('#result')
 t.fill('#p1','21')
 assert t.is_disabled('#record')
 t.fill('#p1','17')
 t.fill('#thesis','<img src=x onerror=alert(1)>')
 t.click('#record')
 assert t.locator('#paper img').count()==0
 t.reload()
 t.get_by_role('button',name='Paper journal').click()
 t.fill('#openTrades input','25')
 assert '$100.00' in t.inner_text('#openTrades')
 t.click('#openTrades button')
 assert '$100.00' in t.inner_text('#paper')
 assert not errors,errors
