"""Extract priced, non-derivative P/S transactions and selected 13D disclosures."""
import datetime as dt, os, pathlib,json,urllib.request as net,time,xml.etree.ElementTree as ET,re
from concurrent.futures import ThreadPoolExecutor
from threading import Lock, Event
folder=pathlib.Path(os.environ.get('EDGAR_CACHE','.edgar-cache'))
folder.mkdir(exist_ok=True)
day=dt.datetime.now(dt.timezone.utc).date()
lock=Lock()
blocked=Event()
def request(url,path=None):
    if path and path.exists():return path.read_bytes()
    with lock:
        if blocked.is_set():raise RuntimeError('stopped')
        time.sleep(.55)
    req=net.Request(url,headers={'User-Agent':os.environ['SEC_AGENT']})
    try:
        with net.urlopen(req,timeout=25) as response:data=response.read()
    except net.HTTPError as e:
        if e.code in (403,429):blocked.set()
        raise
    if path:path.write_bytes(data)
    return data
def getrow(r):
    t=r['ticker'];c=r['cik']
    x=folder/t
    sub=x.read_bytes() if os.getenv('USE_SUB_CACHE') and x.exists() else request(f'https://data.sec.gov/submissions/CIK{c:010}.json')
    docs=json.loads(sub)['filings']['recent']
    for i,f in enumerate(docs['form']):
        date=docs['filingDate'][i]
        age=(day-dt.date.fromisoformat(date)).days
        if age<0 or not ((age<30 and f in ('4','4/A','144')) or (age<90 and f in ('SCHEDULE 13D','SCHEDULE 13D/A'))):continue
        a=docs['accessionNumber'][i]
        name=docs['primaryDocument'][i].split('/')[-1]
        if not re.fullmatch(r'[\w.-]+\.xml',name):continue
        url=f'https://www.sec.gov/Archives/edgar/data/{c}/{a.replace("-","")}/{name}'
        yield dict(t=t,form=f,day=date,accepted=docs['acceptanceDateTime'][i],url=url,a=a)
def download(d):
    if d['form'] in ('144','4/A'):return
    try:
        raw=request(d['url'],folder/(d['a']+'.xml'))
        ET.fromstring(raw)
    except Exception as e:print('failed',d['t'],d['a'],str(e),flush=True)
def run():
    companies=json.load(open('snapshot.json'))['rows']
    with ThreadPoolExecutor(5) as pool:
        docs=sum(pool.map(lambda r:list(getrow(r)),companies),[])
        print('documents',len(docs),flush=True)
        docs.sort(key=lambda d:(d['form']=='4',d['day']),reverse=False)
        (folder/'docs.json').write_text(json.dumps(docs))
        list(pool.map(download,docs))
    if blocked.is_set():raise RuntimeError('EDGAR unavailable')
    return docs
def parse(d):
    f=d['form']
    if f in ('144','4/A'):return d
    root=ET.fromstring((folder/(d['a']+'.xml')).read_bytes())
    for x in root.iter():x.tag=x.tag.split('}')[-1]
    def val(path,node=root):return (node.findtext('.//'+path) or '').strip()
    if f.startswith('SCHEDULE'):
        purpose=val('transactionPurpose').lower()
        topics=[k for k,p in [('sale language',r'sale of the (company|issuer)|sale of (all|substantially)|sell the company'),('strategic alternatives','strategic alternatives'),('board language',r'nominat|board representation|appoint'),('merger language',r'merger|going private|take.private'),('repurchase','repurchase|buyback')] if re.search(p,purpose)]
        return dict(d,owner=val('reportingPersonName'),percent=val('percentOfClass'),topics=topics)
    owners=root.findall('.//reportingOwner')
    name=val('rptOwnerName')
    title=val('officerTitle') or ('Director' if val('isDirector') in ('true','1') else '10% holder' if val('isTenPercentOwner') in ('true','1') else 'Filer')
    trades=[]
    for x in root.findall('.//nonDerivativeTransaction'):
        code=val('transactionCode',x)
        if code not in ('P','S'):continue
        try:
            qty=float(val('transactionShares/value',x));price=float(val('transactionPricePerShare/value',x))
        except ValueError:continue
        if qty<=0 or price<=0:continue
        trades.append([code,qty,price,val('transactionDate/value',x),val('directOrIndirectOwnership/value',x)])
    return dict(d,owner=name,role=title,co=len(owners),id=val('rptOwnerCik'),plan=val('aff10b5One') in ('true','1'),trades=trades)
def publish(docs):
    rows=[];missing=[]
    for d in docs:
        try:rows.append(parse(d))
        except (OSError,ValueError,ET.ParseError):missing.append(d['t'])
    if len(missing)>len(docs)*.1:raise ValueError('Incomplete download')
    data=dict(asof=str(day),rows=rows,missing=missing)
    pathlib.Path('ownership.json').write_text(json.dumps(data,separators=(',',':'),allow_nan=False))
if __name__=='__main__':publish(run())
