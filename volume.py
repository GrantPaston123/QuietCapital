"""Maintain aggregate FINRA off-exchange volume for the tracked universe."""
import subprocess,json,datetime as dt,urllib.request as net,pathlib,time,os
from zoneinfo import ZoneInfo
path=pathlib.Path('volume.json')
out=json.loads(path.read_text()) if path.exists() else {}
names={r['ticker'] for r in json.load(open('snapshot.json'))['rows']}
now=dt.datetime.now(ZoneInfo('America/New_York'))
end=now.date()-dt.timedelta(days=int(now.hour<18))
for i in range(54):
    day=end-dt.timedelta(days=i)
    key=str(day)
    if day.weekday()>4 or key in {"2026-11-26","2026-12-25","2027-01-01","2027-01-18","2027-02-15","2027-03-26","2027-05-31","2027-06-18","2027-07-05","2027-09-06","2027-11-25","2027-12-24"}:continue
    if key in out and not (os.getenv('RECHECK') and key==max(out)):
        if len(out)>=31:break
        continue
    url=f'https://cdn.finra.org/equity/regsho/daily/CNMSshvol{day:%Y%m%d}.txt'
    time.sleep(.6)
    if key in out and not os.getenv("RECHECK"):continue
    res=subprocess.check_output(['curl','--max-time','35','-LsS','-w','%{http_code}',url])
    code=int(res[-3:])
    if code==404:continue
    if code!=200:raise RuntimeError(code)
    lines=res[:-3].decode().splitlines()
    if not lines[0].startswith('Date|Symbol|ShortVolume'):raise ValueError('Unexpected columns')
    data={}
    for line in lines[1:]:
        cells=line.split('|')
        if len(cells)!=6 or cells[1] not in names:continue
        date,t,short,exempt,total,markets=cells
        if date!=day.strftime('%Y%m%d'):raise ValueError(date)
        if float(total)>0:data[t]=[round(float(total),3),round(float(short)/float(total),6)]
    if not data:raise ValueError('No tracked names in file')
    out[key]=data;print(key,len(data),flush=True)
    out={k:out[k] for k in sorted(out,reverse=True)[:31]}
    path.write_text(json.dumps(out,separators=(',',':')))
    if len(out)>=31:break
if not out:raise ValueError('No coverage')
