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
html.write_text(s)
