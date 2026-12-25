"""Public observations only. Keep dated snapshots when a source is unavailable."""
import datetime as dt
import json, time, statistics, re, gzip
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlencode,quote
from urllib.request import Request,urlopen
from markets import number

now=dt.datetime.now(dt.timezone.utc)
stamp=now.isoformat(timespec='seconds')
path=Path('radar.json')
ua='QuietCapital/2.0 (https://github.com/GrantPaston123/QuietCapital)'
def get(url):
    req=Request(url,headers={'User-Agent':ua,'Accept-Encoding':'gzip'})
    with urlopen(req,timeout=16) as f:
        return json.loads(gzip.decompress(f.read()) if f.headers.get('Content-Encoding')=='gzip' else f.read())

def contract(m,kal):
    if kal:
        if m.get('status') not in ('active','open'):return
        b,a,v,prev=[number(m.get(k)) for k in ('yes_bid_dollars','yes_ask_dollars','volume_24h_fp','previous_price_dollars')]
        delta=None
        i=m['ticker']
        title=m['title']
        if m.get('yes_sub_title') and m['yes_sub_title'] not in title:title+=' · '+m['yes_sub_title']
        slug=i
        end=m['close_time']
    else:
        if m.get('closed') or not m.get('active') or not m.get('acceptingOrders'):return
        out=m.get('outcomes')
        if (json.loads(out) if isinstance(out,str) else out)!=['Yes','No']:return
        b,a,v,delta,last=[number(m.get(k)) for k in ('bestBid','bestAsk','volume24hr','oneDayPriceChange','lastTradePrice')]
        prev=last-delta if last and delta is not None else None
        i=str(m['id'])
        title=m['question']
        slug=(m.get('events') or [{}])[0].get('slug') or ''
        end=m.get('endDate')
    if not (a and b and 0<b<a<1 and v and v>0 and end and title):return
    if dt.datetime.fromisoformat(end.replace('Z','+00:00'))<=now:return
    return dict(id=i,title=title[:230],b=b,a=a,v=round(v,1),prev=round(prev,5) if prev and 0<prev<1 else None,
                end=end,slug=slug,market=m.get('slug',''),seen=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'))

def scan(kal):
    url='https://external-api.kalshi.com/trade-api/v2/markets' if kal else 'https://gamma-api.polymarket.com/markets/keyset'
    params=dict(limit=1000,status='open',mve_filter='exclude') if kal else dict(limit=100,closed='false',order='volume24hr',ascending='false')
    rows={};count=0;done=False;start=time.monotonic()
    for page in range(400):
        if time.monotonic()-start>165:break
        try:
            data=get(url+'?'+urlencode(params))
            batch=data['markets'] if 'markets' in data else data['data']
            count+=len(batch)
            for m in batch:
                try:r=contract(m,kal)
                except (KeyError,ValueError,TypeError):continue
                if r:rows[r['id']]=r
            cursor=data.get('cursor' if kal else 'next_cursor')
            if not cursor:
                done=True
                break
            params['cursor' if kal else 'after_cursor']=cursor
            time.sleep(.16)
        except Exception as e:
            print(kal,page,str(e)[:130])
            break
    if not rows:raise ValueError('no qualifying books')
    return dict(at=stamp,count=count,complete=done,eligible=len(rows),rows=sorted(rows.values(),key=lambda x:-x['v'])[:1250])

def attention():
    rows={}
    for page in range(1,6):
        try:
            data=get('https://apewisdom.io/api/v1.0/filter/all-stocks/page/'+str(page))
            for m in data['results']:
                t=m['ticker']
                if re.fullmatch('[A-Z][A-Z0-9.-]{0,8}',t):
                    rows[t]=[int(m['mentions']),number(m.get('mentions_24h_ago')),str(m.get('name') or t)[:80]]
            if page>=int(data['pages']):break
            time.sleep(.45)
        except Exception as e:
            print(e)
            break
    if not rows:raise ValueError('no mentions')
    return dict(at=stamp,rows=rows)

articles={'GPRO':'GoPro','SG':'Sweetgreen','PLAY':"Dave_&_Buster's",'BROS':'Dutch_Bros._Coffee','SHAK':'Shake_Shack','CAKE':'The_Cheesecake_Factory','JACK':'Jack_in_the_Box','WEN':"Wendy's",'COCO':'Vita_Coco','CBRL':'Cracker_Barrel','BLMN':"Bloomin’_Brands",'PZZA':"Papa_John's_Pizza",'ZUMZ':'Zumiez','LOCO':'El_Pollo_Loco_(United_States)','CHGG':'Chegg','RGR':'Sturm,_Ruger_&_Co.','NDLS':'Noodles_&_Company','SHOO':'Steve_Madden_(company)','JILL':'J.Jill','AMCX':'AMC_Networks','BOOT':'Boot_Barn','DIN':'Dine_Brands_Global'}
def wiki():
    rows={}
    for t,name in articles.items():
        try:
            url='https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia.org/all-access/user/'+quote(name,safe='')+'/daily/'+(now-dt.timedelta(days=19)).strftime('%Y%m%d')+'/'+(now-dt.timedelta(days=1)).strftime('%Y%m%d')
            x=sorted(get(url)['items'],key=lambda x:x['timestamp'])
            if len(x)>=15:
                rows[t]=[x[-1]['views'],statistics.median(i['views'] for i in x[-15:-1]),x[-1]['timestamp'][:8],name]
        except Exception as e:
            print(t,e)
            if getattr(e,'code',0) in (403,429):break
        time.sleep(.35)
    if not rows:raise ValueError('no readership')
    return dict(at=stamp,rows=rows)

def main():
    result=json.loads(path.read_text()) if path.exists() else {}
    jobs={'Kalshi':lambda:scan(True),'Polymarket':lambda:scan(False),'mentions':attention}
    if stamp[:13]!=result.get('wiki',{}).get('at','')[:13]:jobs['wiki']=wiki
    with ThreadPoolExecutor(4) as pool:
        tasks={k:pool.submit(fn) for k,fn in jobs.items()}
        good=0
        for k,task in tasks.items():
            try:
                item=task.result()
                print(k,len(item['rows']),item.get('count'))
                result[k]=item
                good+=1
            except Exception as e:print('::warning::',k,str(e)[:150])
    if not good:raise RuntimeError('No updates')
    if 'mentions' in result:
        history=result.setdefault('days',{})
        history[result['mentions']['at'][:10]]=[t for t,(n,p,_) in result['mentions']['rows'].items() if n>=5 and p is not None and n>=2*p]
        result['days']={k:history[k] for k in sorted(history)[-8:]}
    path.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'),allow_nan=False))
if __name__=='__main__':main()
