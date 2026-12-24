"""Generate a point-in-time filing review queue from SEC submissions."""
from earnings import trend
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
from history import category,cohort
def parse(cik,d):
    r=d['filings']['recent']
    events=[];data=[];recent=[];reports=[0,0]
    for i,date in enumerate(r['filingDate']):
        day=dt.date.fromisoformat(date)
        age=(today-day).days
        if not 0<=age<180:continue
        f=r['form'][i];it=r['items'][i];a=r['accessionNumber'][i]
        data.append((day.toordinal(),category(f)))
        if f=='8-K':reports[age>=90]+=1
        if len(recent)<4:recent.append([date,f,a])
        k=classify(f,it)
        if category(f) in ('event','known'):k='Transaction'
        if k:events.append([date,k,f,it,a])
    group=cohort(data,today.toordinal())
    if r['filingDate'][-1]>(today-dt.timedelta(days=179)).isoformat():group='missing'
    return dict(cik=cik,name=d['name'],ticker=d['tickers'][0],sector=d['sicDescription'],latest=r['filingDate'][0],events=events,recent=recent,reports=reports,group=group)
def facts(d):
    tags=d['facts']['us-gaap']
    data={}
    for name,tag in [('cash','CashAndCashEquivalentsAtCarryingValue'),('assets','Assets'),('liabilities','Liabilities'),('ca','AssetsCurrent'),('cl','LiabilitiesCurrent'),('debt','LongTermDebtNoncurrent')]:
        for x in tags.get(tag,{}).get('units',{}).get('USD',[]):
            if x['form'] in ('10-K','10-Q','10-K/A','10-Q/A') and x['filed']<=str(today) and 'start' not in x:
                data.setdefault(x['end'],{})[name]=round(x['val']/1e6,3)
    for end in sorted(data,reverse=True):
        if 'assets' in data[end]:return dict(end=end,trend=trend(tags,end),**data[end])
    return {}
def fetch(cik,kind):
    if os.getenv('QC_CACHE'):
        return json.loads((pathlib.Path(os.environ['QC_CACHE'])/f'{cik}-{kind}').read_bytes())
    prefix='submissions' if kind=='s' else 'api/xbrl/companyfacts'
    req=net.Request(f'https://data.sec.gov/{prefix}/CIK{cik:010}.json',headers={'User-Agent':os.environ['SEC_AGENT'].strip()})
    for attempt in range(3):
        time.sleep((.55,2,5)[attempt])
        try:
            with net.urlopen(req,timeout=18) as f:return json.load(f)
        except net.HTTPError as e:
            if e.code in (403,429):
                print('::warning::SEC denied access. Stopping immediately and retaining saved data.')
                raise
            if e.code<500 or attempt==2:raise
        except (net.URLError,TimeoutError):
            if attempt==2:raise
def main():
    previous={r['cik']:r for r in json.loads((root/'snapshot.json').read_text())['rows']}
    rows=[];failed=[];unavailable=[]
    for cik in map(int,(root/'ciks.txt').read_text().split()):
        old=previous.get(cik,{})
        try:
            row=parse(cik,fetch(cik,'s'))
            if old.get('latest','')>row['latest']:raise ValueError('Older response')
        except Exception as ex:
            if getattr(ex,'code',0) in (403,429):raise
            print(cik,ex);failed.append(cik);continue
        fin=old.get('fin',{})
        if not fin or old.get('latest')!=row['latest'] or os.getenv('QC_FACTS')=='yes':
            try:fin=facts(fetch(cik,'f')) or fin
            except Exception as ex:
                if getattr(ex,'code',0) in (403,429):raise
                print(cik,ex);unavailable.append(cik)
        row['fin']=fin
        rows.append(row)
    if not rows or len(failed)>len(rows)*.1:raise RuntimeError('Incomplete SEC scan')
    out=dict(asof=str(today),checked=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),rows=rows,failed=failed,unavailable=unavailable)
    (root/'snapshot.json').write_text(json.dumps(out,separators=(',',':')))
if __name__=='__main__':main()
