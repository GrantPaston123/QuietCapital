"""Collect public championship YES books. No accounts or trading endpoints."""
import datetime as dt
import json
import math
import pathlib
import time
import urllib.request

EVENTS = {
    'CFB': 'ncaa-football-2026-national-champion',
    'NFL': 'pro-football-2027-champion-20260729185915366',
    'NBA': 'nba-2027-champion',
}
def number(value):
    try:
        n = float(value)
        if math.isfinite(n): return n
    except (ValueError, TypeError):
        pass

def parse(event, slug):
    if event['slug'] != slug or event.get('closed'): raise ValueError('event unavailable')
    rows = []
    for m in event['markets']:
        if m.get('closed') or not m.get('active') or not m.get('acceptingOrders'): continue
        outcomes = m.get('outcomes')
        if isinstance(outcomes, str): outcomes = json.loads(outcomes)
        if outcomes != ['Yes','No']: continue
        bid, ask = map(number, (m.get('bestBid'), m.get('bestAsk')))
        if bid is None or ask is None or not 0 < bid <= ask < 1: continue
        rows.append(dict(id=str(m['id']),team=m.get('groupItemTitle') or m['question'],
                         question=m['question'],slug=m['slug'],bid=bid,ask=ask,
                         change=number(m.get('oneDayPriceChange')),volume=number(m.get('volume24hr')),
                         updated=m.get('updatedAt')))
    if not rows: raise ValueError('no active two-sided books')
    return dict(title=event['title'],slug=slug,rows=rows,
                checked=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'))

def main():
    path = pathlib.Path('markets.json')
    result = json.loads(path.read_text()) if path.exists() else {}
    good = 0
    for key,slug in EVENTS.items():
        for attempt in range(3):
            try:
                req=urllib.request.Request('https://gamma-api.polymarket.com/events/slug/'+slug,
                    headers={'User-Agent':'QuietCapital/1.0 (+https://grantpaston123.github.io/QuietCapital/)'})
                with urllib.request.urlopen(req,timeout=18) as f: event=json.load(f)
                result[key]=parse(event,slug)
                print(key,len(result[key]['rows']),result[key]['title'])
                good+=1
                break
            except Exception as exc:
                print(key, str(exc)[:160])
                if getattr(exc,'code',0) in (403,404,429) or attempt==2:
                    print('::warning::'+key+' unavailable. Retaining any prior dated book.')
                    break
                time.sleep(2**(attempt+1))
    if not good: raise RuntimeError('No new market data')
    path.write_text(json.dumps(result,separators=(',',':'),allow_nan=False))

if __name__=='__main__':main()
