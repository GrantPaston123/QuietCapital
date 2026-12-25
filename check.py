from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':1260,'height':900})
 p.set_default_timeout(2500)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  f=Path(r.request.url.split('/')[-1].split('?')[0])
  if f.is_file(): r.fulfill(path=f,headers={'Access-Control-Allow-Origin':'*'})
  else:r.abort()
 p.route('**/*',route)
 p.goto('https://localhost/index.html')
 p.wait_for_function("document.getElementById('coverage').textContent.includes('scanned')",timeout=8000)
 print(errors,p.locator('body').inner_text()[:820],flush=True)
 assert p.locator("#today").is_visible()
 p.click('nav [data-view=pounce]')
 assert 0<p.locator('#qcPicks .rank').count()<=15
 print("Ranked stocks",p.locator('#qcPicks .rank').count())
 p.locator('#qcPicks [data-qctape]').first.click()
 assert p.locator('#tapeView').is_visible()
 p.fill('#qcTicker','gpro')
 p.press('#qcTicker','Enter')
 for period in ['24H','5D','1M','3M','6M','1Y','5Y']:
  p.click('[data-qcperiod="'+period+'"]')
  assert p.locator('#qcChart iframe').get_attribute('title')=='NASDAQ:GPRO price history '+period
 p.click('nav [data-view=pounce]')
 p.click('#qcRankBy button:last-child')
 assert p.locator('#qcPicks .rank').count()<=15
 p.click('nav button[data-view=today]:not(.logo)')
 p.locator('#topMarket').click()
 print(p.locator('#coverage').inner_text(),p.locator('#contracts').inner_text()[:290],flush=True)
 p.select_option('#bookSort',label='Most active')
 p.locator('[data-book]').filter(visible=True).first.click()
 p.fill('#plan2 [name=target]','80')
 p.click('#plan2 button[type=submit]')
 p.select_option('#bookSort',label='My plans')
 assert p.locator('#contracts [data-book]').count()==1
 p.click('#sports summary')
 p.click('[data-league=NBA]')
 p.click('nav button.current:not(.logo)')
 p.click('nav button[data-view=today]:not(.logo)')
 p.fill('#dailySearch','GPRO')
 p.click('#stockFeed [data-range]')
 p.fill('#qcStartPrice','100')
 assert '$110.00' in p.locator('#qcRanges').inner_text() and '$90.00' in p.locator('#qcRanges').inner_text()
 p.click('#qcClosePlan')
 p.click('#stockFeed [data-pin]')
 p.click('#saved')
 assert 'GPRO' in p.locator('#stockFeed').inner_text()
 p.fill('#dailySearch','GPRO')
 p.click('#stockFeed [data-look]')
 print('research',p.locator('#instant option:checked').inner_text())
 p.set_viewport_size({'width':375,'height':800})
 for k in ['today','pounce','tapeView','predictions','home','flights']:
  p.locator('nav [data-view='+k+']:not(.logo)').click()
  print(k,p.evaluate('document.body.scrollWidth'))
  assert p.evaluate("document.body.scrollWidth")<=375
 assert not errors,errors
 # Optional external widget diagnostic, kept separate from the offline checks.
 p.unroute('**/*')
 p.on('console',lambda msg:print('error',msg.text[:120]) if msg.type=='error' else None)
 p.on('pageerror',lambda err:print('err',str(err)[:200]))
 p.set_viewport_size({'width':1100,'height':800})
 p.click('nav [data-view=tapeView]')
 for label in ['5D']:
  p.click('[data-qcperiod="'+label+'"]')
  p.wait_for_timeout(6500)
  print('Widget',label,[(frame.url[:1050],frame.locator('body').inner_text(timeout=2000)[:240],frame.locator('canvas').count()) for frame in p.frames[1:] if 'tradingview' in frame.url])
  for f in p.frames[1:]:
   if 'tradingview-widget.com' in f.url:
    p.evaluate("url=>document.getElementById('qcChart').innerHTML='<iframe></iframe>'",f.url)
    p.locator('#qcChart iframe').evaluate('(el,url)=>el.src=url',f.url)
    p.wait_for_timeout(5500)
    print('Direct',[(ff.url[:70],ff.locator('body').inner_text(timeout=2000)[:180],ff.locator('canvas').count()) for ff in p.frames[1:] if 'tradingview' in ff.url])
    break
