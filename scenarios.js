const priceMove=r=>{const z=quote(r.ticker);return z?z.last/z.prev-1:0}
// Prices and separate hypothetical assumptions. Nothing here places orders.
const personalQuotes={},drafts={}
let budget=500,token=''
const targetText=x=>x<1?priceText(x):cashUSD(x)
const priceText=x=>Number.isFinite(x)?'$'+x.toFixed(x<1?4:Math.round(x*1000)%10?3:2):'—'
const quote=t=>personalQuotes[t]||prices[t]
const stamp=x=>new Date(x).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})
const fmtReturn=n=>(n>0?'+':'')+(100*n).toFixed(1)+'%'
const defaults=r=>{
 const g=Math.max(-8,Math.min(8,Math.round(100*(r.m.growth||0))))
 return [[g-10,-15],[g,0],[g+10,15]]
}
const calcCase=(p,g,m)=>p*(1+g/100)*(1+m/100)
function tableRow(r,s){
 const z=quote(r.ticker),change=z?z.last/z.prev-1:null
 const metric=s===6?deltaText(r.m.growth):s===7?(r.m.marginChange===null?'—':(r.m.marginChange*100).toFixed(1)):s===5?(r.f.ratio?.toFixed(2)??'—'):r.events.length
 return `<tr class="${r.cik===chosen?'active':''}" onclick="choose(${r.cik})"><td><button class=plain>${r.pref.star?'★ ':''}${esc(r.ticker)}</button><span>${esc(r.name)}</span></td>
 <td title="${z?stamp(z.time):''}">${priceText(z?.last)}</td><td class="${change<0?'red':'mint'}">${change===null?'—':fmtReturn(change)}</td><td>${metric}</td><td>${money(r.cap)}</td><td class=advanced>${r.stat?pct(r.stat.rate):r.group==='public'?'Filed':'—'}</td></tr>`
}
function widget(id,t,mode){
 const z=prices[t]
 if(!z||!['NASDAQ','NYSE'].includes(z.exchange)||!/^[-A-Z0-9.]+$/.test(t))return
 const symbol=z.exchange+':'+t, news=mode==='timeline'
 const config={symbol,width:'100%',colorTheme:'light',isTransparent:true,locale:'en',...(news?{feedMode:'symbol',height:390,displayMode:'regular'}:{})}
 const frame=document.createElement('iframe')
 frame.setAttribute('sandbox','allow-scripts allow-popups allow-popups-to-escape-sandbox')
 frame.title=(news?'News for ':'Market quote for ')+t
 frame.style.cssText='border:0;width:100%;height:'+(news?430:156)+'px'
 frame.srcdoc=`<!doctype html><meta charset=utf-8><style>body{margin:0;background:#101c24;color:#9db1bd;font:12px Arial}a{color:#87e9ba}</style><div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div><div class="tradingview-widget-copyright"><a href="https://www.tradingview.com/symbols/${z.exchange}-${t}/" rel="noopener nofollow" target="_blank"><span class="blue-text">${t} on TradingView</span></a></div><script type="text/javascript" src="https://s3.tradingview.com/external-embedding/embed-widget-${mode}.js" async>${JSON.stringify(config)}<\/script></div>`
 el(id).replaceChildren(frame)
}
function scenario(r){
 const box=el('scenarios')
 if(!r){box.innerHTML='<p>Choose a different filter to see price scenarios.</p>';return}
 const t=r.ticker,z=quote(t),seed=prices[t],d=drafts[t]??={cases:defaults(r),premium:30}
 const url='https://stockanalysis.com/stocks/'+t.toLowerCase()+'/'
 const old=z&&Date.now()-Date.parse(z.time)>86400000
 box.innerHTML=`<div class="row topprice"><div><small>${esc(t)} · ${esc(r.name)}</small><div class=pricebar><b>${priceText(z?.last)}</b><span class="${z&&z.last<z.prev?'red':'mint'}">${z?fmtReturn(z.last/z.prev-1)+' vs previous close':'Enter a price'}</span></div>
 <p class="${old?'amber':''}">${z?esc(z.source)+' · '+stamp(z.time)+(old?' · Stale price':' · Snapshot'):'No quote available'}</p></div>
 <div class=actions><button id=liveBtn>Quote & news ↗</button><button id=saveTicker>${r.pref.star?'★ Saved':'☆ Save'}</button><a target=_blank rel=noopener href="${url}">Check price ↗</a></div></div>
 ${seed?'<div class=range><small>52-week low '+priceText(seed.lo)+'</small><div><i style="left:'+Math.min(100,Math.max(0,100*(z.last-seed.lo)/(seed.hi-seed.lo)))+'%"></i></div><small>High '+priceText(seed.hi)+'</small></div>':''}
 ${seed?.session?`<details><summary>Inside the trading day · ${stamp(seed.session.time)}</summary><p>Opened at ${priceText(seed.session.open)} · Low ${priceText(seed.session.low)} · High ${priceText(seed.session.high)} · ${seed.session.volume?fmt(seed.session.volume):'—'} shares traded. Saved closing session from Stock Analysis.</p></details>`:''}
 <div class=row><h2>Try an investment</h2><div class=amounts><label>Amount $<input id=amount type=number min=1 max=100000000 step=any value="${budget}"></label><label>Starting price $<input id=startPrice type=number step=any min=0.0001 value="${d.price??z?.last??''}"></label></div></div>
 <p>Three possible outcomes in 12 months. Change the inputs to test your own view. These are examples, not price targets.</p>
 <div id=caseGrid></div>
 <div class="box row"><label>Profit goal $<input type=number id=goal value="${d.goal??100}" min=0 step=any style="max-width:130px"></label><div style="flex:1;min-width:190px"><b id=needed></b><p id=hurdle></p></div></div>
 <div id=buyout></div>
 <details id=tune><summary>Change the assumptions</summary>
 <p>Sales growth means how much more or less the company sells. Valuation change means how much more or less investors pay per dollar of sales. Shares outstanding stay constant.</p>
 <div class=editgrid><b>Case</b><b>Sales growth %</b><b>Valuation change %</b>${d.cases.map((v,i)=>'<b>'+['Bear','Base','Bull'][i]+'</b>'+v.map((n,j)=>'<input aria-label="'+['Bear','Base','Bull'][i]+(j?' valuation':' sales')+'" class=assume type=number min=-99 max=300 step=any value="'+n+'">').join('')).join('')}</div>
 <p>Price = starting price × (1 + sales growth) × (1 + valuation change). The default base repeats ${r.m.growth==null?'0% because comparable sales are missing':'the latest year-over-year sales change ('+deltaText(r.m.growth)+'), rounded and limited to ±8%'}. Bear and bull shift sales growth by 10 percentage points and valuation by 15%. These are adjustable stress tests. Debt, changes in profit margins and new shares can change the outcome.</p>
 <button id=revert>Reset this stock</button></details>
 <div class=row><button id=usePlan>Test downside & upside →</button><button id=pickStock>Choose another stock ↓</button></div>
 <p class=sub>Fractional shares assumed. Excludes taxes, dividends and fees. A loss could reach your entire investment.</p>`
 el('saveTicker').onclick=()=>{r.pref.star=!r.pref.star;save();draw()}
 el('liveBtn').onclick=()=>showMarket(r)
 el('pickStock').onclick=()=>el('lenses').scrollIntoView()
 el('revert').onclick=()=>{delete drafts[t];scenario(r)}
 const inputs=[...box.querySelectorAll('.assume')]
 function updateCases(){
  const p=el('startPrice').valueAsNumber,b=el('amount').valueAsNumber
  const btn=el('usePlan')
  btn.disabled=true;el('needed').textContent='';el('hurdle').textContent=''
  if(!(p>=.0001&&p<=1e7&&b>=1&&b<=1e8)||inputs.some(a=>!a.value||!a.validity.valid)){
   el('caseGrid').textContent='Use a positive price, an investment of at least $1 and changes between −99% and 300%.'
   el('buyout').innerHTML='';return
  }
  budget=b
  d.cases=d.cases.map((_,i)=>[inputs[2*i].valueAsNumber,inputs[2*i+1].valueAsNumber])
  const vals=d.cases.map(([g,m])=>calcCase(p,g,m))
  const label=(x,verb)=>verb+(x===0?' stay flat':x>0?' rise '+Number(x.toFixed(2))+'%':' fall '+Math.abs(Number(x.toFixed(2)))+'%')
  el('caseGrid').innerHTML=vals.map((v,i)=>{
   const [g,m]=d.cases[i],ret=v/p-1
   return `<section class="case c${i}"><small>${['Bear · downside','Base · middle','Bull · upside'][i]}</small><b>${targetText(v)}</b><strong class="${ret<0?'red':'mint'}">${fmtReturn(ret)} · ${ret>=0?'+':''}${cashUSD(b*ret)}</strong><p>${label(g,'Sales')}. ${m===0?'Investors pay the same per dollar of sales.':'Investors pay '+Math.abs(m)+'% '+(m<0?'less':'more')+' per dollar of sales.'}</p><div>Ends at <b>${cashUSD(b*v/p)}</b></div></section>`
  }).join('')
  function target(){
    const goal=el('goal').valueAsNumber
    if(!Number.isFinite(goal)||goal<0||goal>1e9){el('needed').textContent='Enter a profit goal from $0 to $1 billion.';el('hurdle').textContent='';return}
    d.goal=goal
    const required=p*(1+goal/b)
    el('needed').textContent='To earn '+cashUSD(goal)+', the stock needs to reach '+targetText(required)+' ('+fmtReturn(goal/b)+').'
    el('hurdle').textContent=(required>Math.max(...vals)?'Above all three scenarios. ':'')+(seed?'That is '+(100*Math.abs(required/seed.hi-1)).toFixed(1)+'% '+(required>=seed.hi?'above':'below')+' the saved 52-week high.':'')
  }
  target()
  const ordered=vals[0]<=vals[1]&&vals[1]<=vals[2]
  if(!ordered)el('caseGrid').insertAdjacentHTML('beforeend','<p class=amber>Cases are out of order. Check your assumptions.</p>')
  el('buyout').innerHTML=`<div class=row><div><small>Separate buyout example</small><h3>What if a buyer pays <span id=bidLabel></span> extra?</h3></div><b id=offer></b></div><input aria-label="Buyout premium" id=premium type=range min=0 max=100 step=1 value="${d.premium}"><p id=dealNet></p>`
  function deal(){
   d.premium=+el('premium').value
   el('bidLabel').textContent=d.premium+'%'
   el('offer').textContent=targetText(p*(1+d.premium/100))+' per share'
   el('dealNet').textContent='If it closes at that price, your investment becomes '+cashUSD(b*(1+d.premium/100))+'. No offer is assumed.'
  }
  el('premium').oninput=deal;deal()
  btn.disabled=!(ordered&&vals[0]<p&&vals[2]>p)
  btn.onclick=()=>{openPlan(r);[p,vals[0],vals[2],b].forEach((v,i)=>el('p'+i).value=+v.toFixed(6));el('p0').dispatchEvent(new Event('input'));el('p4').focus()}
 }
 el('goal').oninput=updateCases;el('amount').oninput=updateCases
 el('startPrice').oninput=()=>{if(el('startPrice').valueAsNumber>0)d.price=el('startPrice').valueAsNumber;updateCases()}
 inputs.forEach(x=>x.oninput=updateCases)
 updateCases()
}
function showMarket(r){
 const t=r.ticker,modal=el('market')
 modal.innerHTML=`<div class=row><h2>${esc(t)} · Market check</h2><button id=closeMarket>Close</button></div><p>TradingView may be delayed. Compare the timestamp with your broker. Embedded quotes do not automatically change the examples.</p>
 <div class=box><small>Saved reference · ${stamp(quote(t)?.time||Date.now())}</small><h2>${priceText(quote(t)?.last)}</h2>Use the source links below if the embedded panel is unavailable.</div><div id=tickerFrame></div>
 <div class=row><a target=_blank rel=noopener href="https://finance.yahoo.com/quote/${t}/">Yahoo Finance ↗</a><a target=_blank rel=noopener href="https://stockanalysis.com/stocks/${t.toLowerCase()}/">Stock Analysis ↗</a><a target=_blank rel=noopener href="https://www.sec.gov/edgar/browse/?CIK=${r.cik}">SEC filings ↗</a></div>
 <details><summary>Update this stock with my Finnhub key</summary><p>Optional. Your key goes to Finnhub only and stays in this tab’s memory until cleared or reloaded. The latest reported trade will reset your starting price.</p>
 <input aria-label="Finnhub key" id=apiKey type=password autocomplete=off placeholder="Personal API key"><button id=requestQuote>Get price</button><button id=forget>Clear key</button><p id=apiState role=status></p></details>
 <h3>Recent headlines</h3><div id=newsFrame></div><a target=_blank rel=noopener href="https://finance.yahoo.com/quote/${t}/news/">More news ↗</a>`
 modal.showModal()
 modal.onclose=()=>modal.replaceChildren();el('closeMarket').onclick=()=>modal.close()
 widget('tickerFrame',t,'single-quote');widget('newsFrame',t,'timeline')
 el('apiKey').placeholder=token?'Key loaded for this tab':'Personal API key'
 el('forget').onclick=()=>{keyVersion++;token='';el('apiKey').value='';el('apiKey').placeholder='Personal API key';el('apiState').textContent='Cleared.'}
 const status=el('apiState'),btn=el('requestQuote')
 btn.onclick=async()=>{
   token=el('apiKey').value.trim()||token;el('apiKey').value=''
   if(!token){status.textContent='Enter your personal key.';return}
   btn.disabled=true;status.textContent='Checking the latest trade…'
   try{
    const data=await requestTicker(t,keyVersion)
    draw();status.textContent=priceText(data.c)+' · '+stamp(data.t*1000)+' · applied to scenarios.'
   }catch{status.textContent='No newer verified quote. Check access or enter a broker price on the main screen.'}
   finally{btn.disabled=false}
 }
}

let keyVersion=0
async function requestTicker(t,version,reset=true){
    if(version!==keyVersion||!token)throw Error()
    let res
    for(let attempt=0;attempt<2;attempt++){
      try{
        res=await fetchQuote(t)
        if(res.status<500)break
      }catch(e){if(attempt)throw e}
      if(!attempt)await new Promise(done=>setTimeout(done,1800))
      if(version!==keyVersion)throw Error()
    }
    if(!res.ok)throw Object.assign(Error(),{status:res.status})
    function fetchQuote(t){

      return fetch('https://finnhub.io/api/v1/quote?symbol='+encodeURIComponent(t),{headers:{'X-Finnhub-Token':token},credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)})
    }
    const data=await res.json()
    if(version!==keyVersion||!res.ok||![data.c,data.pc,data.t].every(v=>Number.isFinite(v)&&v>0)||data.t*1000<Date.parse(quote(t)?.time||0)||data.t*1000>Date.now()+600000)throw Error()
    personalQuotes[t]={...prices[t],last:data.c,prev:data.pc,time:new Date(data.t*1000).toISOString(),source:'Finnhub'}
    if(reset && drafts[t])delete drafts[t].price
    return data
}
