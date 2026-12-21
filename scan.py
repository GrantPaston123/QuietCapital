"""Generate a point-in-time filing review queue from SEC submissions."""
import json,os,time,datetime as dt,urllib.request as net,pathlib,re
root=pathlib.Path(__file__).resolve().parent
today=dt.date.today()
def classify(form,items):
    s=set(items.replace(' ','').split(','))
    if re.match(r'^(PREM14|DEFM14|SC TO-T|SC 14D9|SCHEDULE TO-T|SC 13E3|S-4$)',form):return 'Transaction'
    if form in ('SCHEDULE 13D','SCHEDULE 13D/A','SC 13D','SC 13D/A'):return 'Ownership'
    if form in ('PREC14A','DEFC14A','DFAN14A'):return 'Solicitation'
    if form in ('8-K','8-K/A'):
        if s & {'1.03','2.04','3.01','4.02'}:return 'Risk'
        if '2.01' in s:return 'Transaction'
        if '5.02' in s:return 'Leadership'
        if '5.03' in s:return 'Governance'
        if '1.01' in s:return 'Agreement'
        if '2.05' in s:return 'Restructuring'
        if '2.03' in s:return 'Debt'
    if form in ('S-3','424B5','S-3ASR'):return 'Financing'
def parse(cik,d):
    r=d['filings']['recent']
    events=[]
    for i,date in enumerate(r['filingDate']):
        age=(today-dt.date.fromisoformat(date)).days
        if not 0<=age<180:continue
        form=r['form'][i];items=r['items'][i];kind=classify(form,items)
        if kind:events.append([date,kind,form,items,r['accessionNumber'][i]])
    return dict(cik=cik,name=d['name'],ticker=d['tickers'][0] if d['tickers'] else str(cik),sector=d['sicDescription'],latest=r['filingDate'][0],events=events)
if __name__=='__main__':
    agent=os.environ['SEC_AGENT']
    rows=[]; failures=[]
    for cik in map(int,(root/'ciks.txt').read_text().split()):
        time.sleep(.55)
        try:
            req=net.Request(f'https://data.sec.gov/submissions/CIK{cik:010}.json',headers={'User-Agent':agent})
            with net.urlopen(req,timeout=15) as f:row=parse(cik,json.load(f))
            print(row['ticker'],row['latest'],len(row['events']),flush=True);rows.append(row)
        except Exception as e:
            print(cik,e);failures.append(cik)
            if getattr(e,'code',0) in (403,429):raise
    if not rows:raise RuntimeError('No filings retrieved')
    out=json.dumps(dict(asof=str(today),rows=rows,failed=failures),ensure_ascii=True).replace('<','\\u003c')
    (root/'snapshot.json').write_text(out)
    path=root/'index.html'
    if path.exists():
        html=path.read_text()
        caps=json.dumps(json.loads((root/'caps.json').read_text())).replace('<','\\u003c')
        html=re.sub(r'const caps=.*',lambda _: 'const caps='+caps,html,count=1)
        a,b=html.split('<!--DATA-->');_,c=b.split('<!--END-->')
        path.write_text(a+'<!--DATA--><script type="application/json" id="data">'+out+'</script><!--END-->'+c)
