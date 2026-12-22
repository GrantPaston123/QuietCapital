"""Public attention and news metadata. A missing source keeps its last dated observation."""
import subprocess,datetime as dt,json,os,re,sys,time,urllib.parse as url,xml.etree.ElementTree as ET
from pathlib import Path
from email.utils import parsedate_to_datetime
from concurrent.futures import ThreadPoolExecutor
path=Path('pulse.json')
out=json.loads(path.read_text()) if path.exists() else {}
now=dt.datetime.now(dt.timezone.utc)
tick=set(json.load(open('prices.json')))
names="""BJRI|BJ's Restaurants
PLOW|Douglas Dynamics
KELYA|Kelly Services
TTEC|TTEC
LAKE|Lakeland Industries
GPRO|GoPro
GIII|G-III Apparel
RGR|Sturm Ruger
HCSG|Healthcare Services Group
HELE|Helen of Troy
BGS|B&G Foods
JACK|Jack in the Box
THRY|Thryv
PETS|PetMed Express
CHGG|Chegg
AMCX|AMC Global Media
BKE|The Buckle
CENT|Central Garden
HURN|Huron Consulting
DFIN|Donnelley Financial
CAL|Caleres
GCO|Genesco
SHOO|Steve Madden
DBI|Designer Brands
FLWS|1-800-Flowers
JILL|J.Jill
TLYS|Tilly's
ZUMZ|Zumiez
LOVE|Lovesac
HVT|Havertys
CRI|Carter's
COCO|Vita Coco
FIZZ|National Beverage
CBRL|Cracker Barrel
WEN|Wendy's
DIN|Dine Brands
PLAY|Dave & Buster's
PZZA|Papa Johns
BLMN|Bloomin' Brands
CAKE|Cheesecake Factory
BROS|Dutch Bros
SHAK|Shake Shack
SG|Sweetgreen
KRUS|Kura Sushi
NDLS|Noodles & Company
LOCO|El Pollo Loco
BOOT|Boot Barn"""
names=dict(x.split('|') for x in names.splitlines())
def get(u):
    time.sleep(.5)
    return subprocess.check_output(['curl','-fsSL','--compressed','--max-time','24','--max-filesize','4000000',u])
def safe(t):return isinstance(t,str) and re.fullmatch('[A-Z][A-Z0-9.-]{0,9}',t)
def reddit(which):
    result={};pages=5;read=0
    for i in range(1,6):
        try:
            x=json.loads(get(f'https://apewisdom.io/api/v1.0/filter/{which}/page/{i}'))
            if not x['results'] or int(x['current_page'])!=i:raise ValueError()
        except Exception:
            if not read:raise
            break
        pages=int(x['pages']);read+=1
        for s in x['results']:
            t=s['ticker']
            if safe(t) and (t in tick or int(s['rank'])<=15):
                result.setdefault(t,[int(s['rank']),int(s['mentions']),int(s['mentions_24h_ago']) if s.get('mentions_24h_ago')!=None else None])
        if i>=pages:break
    return dict(items=result,read=read,pages=pages)
def twits():
    x=json.loads(get('https://api.stocktwits.com/api/2/trending/symbols.json'))['symbols']
    if not x:raise ValueError()
    small=[]
    for i,s in enumerate(x,1):
        cap=(s.get("fundamentals") or {}).get("MarketCap")
        if safe(s.get('symbol')) and s.get('exchange') in ('NYSE','NASDAQ','AMEX') and isinstance(cap,(float,int)) and 100<=cap<=2000:
            small.append([s['symbol'],s.get('title','')[:80],round(cap,2),i])
    return dict(small=small,items={s['symbol']:i+1 for i,s in enumerate(x) if safe(s.get('symbol'))})
themes=[
 ('Unconfirmed discussion',r'rumou?r|reportedly|said to|speculat|could .*buy|potential bid|exploring a sale'),
 ('Deal language',r'acquisition|merger|buyout|takeover|go.private|going private|tender offer|strategic alternatives|strategic review|sale process'),
 ('Financial stress',r'chapter 11|bankruptcy|restructur|delisting|liquidity crisis|breach of covenant|default'),
 ('Capital changes',r'repurchase|buyback|offering|convertible|refinanc|debt exchange'),
 ('Control or leadership',r'activist|proxy fight|board of directors|new ceo|resign|steps down|nominates|stake in'),
 ('Outlook change',r'cuts guidance|raises guidance|lowers outlook|withdraws guidance|profit warning|raises outlook')]
def lookup(t):
    name=names[t]
    query=f'"{name}" stock when:30d'
    link='https://news.google.com/rss/search?'+url.urlencode(dict(q=query,hl='en-US',gl='US',ceid='US:en'))
    root=ET.fromstring(get(link))
    if root.tag!='rss':raise ValueError()
    items=[];seen=set()
    for x in root.findall('./channel/item'):
        title=x.findtext('title','').lower()
        src=x.findtext('source','')[:55]
        u=x.findtext('link','')
        if not src or not u.startswith('https://news.google.com/rss/articles/'):continue
        norm=lambda v:re.sub('[^a-z0-9]','',v.lower())
        if norm(name) not in norm(title) and not re.search(r'\b(?:nasdaq|nyse):\s*'+re.escape(t.lower())+r'\b',title):continue
        d=parsedate_to_datetime(x.findtext('pubDate')).astimezone(dt.timezone.utc)
        if not 0<=(now-d).total_seconds()<=30*86400:continue
        category=next((k for k,p in themes if re.search(p,title)),None)
        if not category or (d.date(),category,src) in seen:continue
        seen.add((d.date(),category,src))
        items.append([d.isoformat(timespec='seconds'),category,src,u])
    return sorted(items,reverse=True)[:4]
def check(key,fn):
    try:
        result=fn()
        out[key]=dict(asof=now.isoformat(timespec='seconds'),**result);print(key,len(result['items']),flush=True)
        return True
    except Exception as e:
        print('Unavailable',key,type(e).__name__,flush=True);return False
def news(t):
    return check('news-'+t,lambda:dict(items=lookup(t)))
if __name__=='__main__':
    ok=[check('wsb',lambda:reddit('wallstreetbets')),check('stocks',lambda:reddit('stocks')),check('twits',twits)]
    keys=sorted(tick)
    if '--all' not in sys.argv: keys=sorted(keys,key=lambda t:out.get('news-'+t,{}).get('asof',''))[:12]
    with ThreadPoolExecutor(3) as ex:ok.extend(ex.map(news,keys))
    if not any(ok):raise RuntimeError('No sources refreshed')
    path.write_text(json.dumps(out,separators=(',',':'),sort_keys=True))
