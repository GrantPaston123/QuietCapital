"""Rebuild 90-day SEC filing frequencies from quarterly EDGAR indexes."""
import collections,json,datetime as dt,pathlib,sys,os,time,urllib.request as net
Date=dt.date
def category(form):
    if form in ('PREM14A','DEFM14A','SC 14D9'):return 'event'
    if form in ('425','SC 14D9/A','SC TO-T','SC TO-T/A','SC 13E3','SC 13E3/A'):return 'known'
    if form in ('10-Q','10-K'):return 'periodic'
    if form in ('SCHEDULE 13D','SCHEDULE 13D/A','SC 13D','SC 13D/A'):return 'owner'
    if form=='8-K':return 'report'
    if form in ('S-3','S-3ASR','424B5'):return 'finance'
def cohort(events,cut):
    counts=collections.Counter(k for d,k in events if k and 0<=cut-d<180)
    if counts['event'] or counts['known']:return 'public'
    if not counts['periodic']:return 'missing'
    return ''.join(str(int(v)) for v in (counts['owner']>0,counts['report']>=6,counts['finance']>0))
def rebuild(folder):
    rows=collections.defaultdict(list)
    dates={}
    for year in range(2022,2027):
        for q in range(1,5):
            if year==2022 and q<3 or year==2026 and q>3:continue
            path=folder/f'{year}Q{q}.idx'
            if not path.exists():
                url=f'https://www.sec.gov/Archives/edgar/full-index/{year}/QTR{q}/master.idx'
                time.sleep(1)
                with net.urlopen(net.Request(url,headers={'User-Agent':os.environ['SEC_AGENT']}),timeout=90) as res:path.write_bytes(res.read())
            if path.stat().st_size<1000000:raise ValueError(path)
            with path.open(encoding='latin1') as f:
                for line in f:
                    parts=line.rstrip().split('|')
                    if len(parts)!=5 or not parts[0].isdigit(): continue
                    cik,name,form,date,access=parts
                    k=category(form)
                    if not k:continue
                    if date not in dates:dates[date]=Date.fromisoformat(date).toordinal()
                    rows[int(cik)].append((dates[date],k))
    out={}
    for year in range(2023,2027):
        for q in range(1,5):
            if year==2026 and q==4:continue
            cut=Date(year,3*q-2,1).toordinal()-1
            bucket=collections.defaultdict(lambda:[0,0])
            for cik,events in rows.items():
                group=cohort(events,cut)
                if len(group)!=3:continue
                hit=any(0<d-cut<=90 and k=='event' for d,k in events)
                for key in (group,'all'):
                    bucket[key][0]+=int(hit)
                    bucket[key][1]+=1
            out[f'{year}Q{q}']=dict(bucket)
    return out
if __name__=='__main__':
    folder=pathlib.Path(sys.argv[1]);folder.mkdir(exist_ok=True)
    data=rebuild(folder)
    pathlib.Path('history.json').write_text(json.dumps(data,indent=1))
