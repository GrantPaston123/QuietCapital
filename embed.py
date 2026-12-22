"""Embed a fallback snapshot and reference data for offline use."""
import json,pathlib
def raw(name):
    return json.dumps(json.loads(pathlib.Path(name+'.json').read_text()),separators=(',',':')).replace('<','\\u003c')
html=pathlib.Path('index.html')
s=html.read_text()
a,b=s.split('<!--DATA-->')
_,c=b.split('<!--END-->')
s=a+'<!--DATA--><script type="application/json" id="data">'+raw('snapshot')+'</script><!--END-->'+c
s=s[:s.index('const historyData=')]+'const historyData='+raw('history')+'\nconst caps='+raw('caps')+'\n'+s[s.index('let db='):]
s=s[:s.index("let volume=")]+"let volume="+raw("volume")+"\n"+s[s.index("function flow(t)"):]
html.write_text(s)
s=s[:s.index('// TRADER-BEGIN')]+'// TRADER-BEGIN\n'+pathlib.Path('trader.js').read_text()+'\n'+s[s.index('// TRADER-END'):]
html.write_text(s)
s=s[:s.index('// SCENARIOS-BEGIN')]+'// SCENARIOS-BEGIN\nconst prices='+raw('prices')+'\n'+pathlib.Path('scenarios.js').read_text()+'\n'+s[s.index('// SCENARIOS-END'):]
html.write_text(s)
def safe(name):return raw(name).replace('<','\\u003c')
desk='let pulse='+safe('pulse')+',ownership='+safe('ownership')+'\nconst targets='+safe('consensus')+',cases='+safe('cases')+'\n'
s=s[:s.index('// DESK-BEGIN')]+'// DESK-BEGIN\n'+desk+pathlib.Path('signals.js').read_text()+'\n'+s[s.index('// DESK-END'):]
html.write_text(s)
s=s[:s.index('/* DASH-START */')]+'/* DASH-START */\n'+pathlib.Path('dashboard.css').read_text()+'\n'+s[s.index('/* DASH-END */'):]
s=s[:s.index('// HOME-BEGIN')]+'// HOME-BEGIN\nlet airportFeed='+safe('airports')+'\n'+pathlib.Path('dashboard.js').read_text()+'\n'+s[s.index('// HOME-END'):]
html.write_text(s)
