let marketMode='Trending',savedOnly=false
const smallCap=r=>r.cap>=100&&r.cap<=2000
const changeLabel=r=>`<strong class="${priceMove(r)<0?'red':'mint'}">${priceMove(r)>0?'+':''}${pct(priceMove(r))}</strong>`
const multiple=r=>r.f.ratio?.toFixed(2)+'×'
const byActivity=(a,b)=>(b.f.ratio||0)-(a.f.ratio||0)
function spark(values){
 if(values.length<2)return '—'
 const peak=Math.max(1,...values)
 return `<svg class="spark" viewBox="0 0 100 34" aria-label="Trading or aircraft counts, oldest to newest" role="img">${values.map((v,i)=>{const h=31*v/peak;return `<rect rx=".6" x="${i*100/values.length}" y="${33-h}" width="${76/values.length}" height="${h}" fill="${i===values.length-1?'#194fef':'#92b4ff'}"><title>${fmt(Math.round(v))}</title></rect>`}).join('')}</svg>`
}
const mini=r=>spark(Object.keys(volume).sort().map(d=>volume[d][r.ticker]?.[0]||0))
function viewPage(key){
 document.body.dataset.screen=key
 for(const b of document.querySelectorAll('nav button'))b.classList.toggle('current',savedOnly&&key==='home'?b.id==='saved':b.dataset.view===key)
 window.scrollTo(0,0)
}
function discover(saved){
 savedOnly=saved;marketMode='Trending';el('findStock').value='';renderHome();viewPage('home')
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>b.dataset.view==='home'?discover(false):viewPage(b.dataset.view))
el('saved').onclick=()=>discover(true)
el('findStock').oninput=()=>{marketMode='Trending';renderHome()}
el('home').onclick=e=>{
 const hit=e.target.closest('[data-stock],[data-save],[data-modehome],[data-sky]')
 if(!hit)return
 const {stock,save:key,modehome,sky}=hit.dataset
 if(stock){deskMode=hit.dataset.tab||'overview';chooseSignal(stock);viewPage('research');if(hit.dataset.tab)el('desk').scrollIntoView()}
 else if(key){const r=tradingData().find(r=>r.ticker===key);r.pref.star=!r.pref.star;save();draw()}
 else if(modehome){marketMode=modehome;renderHome()}
 else if(sky!==undefined)viewPage('flights')
}
function renderHome(){
 const all=tradingData(),group=all.filter(smallCap).sort(byActivity),dates=Object.keys(volume).sort(),date=dates.at(-1)
 const query=el('findStock').value.trim().toLowerCase()
 const pool=(savedOnly?all.filter(r=>r.pref.star):query?all:group).filter(r=>(r.ticker+' '+r.name).toLowerCase().includes(query))
 const sortMove=(a,b)=>priceMove(b)-priceMove(a),buys=r=>insiders(r.ticker).spent
 const rows=marketMode==='Gainers'?pool.filter(r=>priceMove(r)>0).sort(sortMove):marketMode==='Losers'?pool.filter(r=>priceMove(r)<0).sort((a,b)=>sortMove(b,a)):marketMode==='Insider buys'?pool.filter(buys).sort((a,b)=>buys(b)-buys(a)):marketMode==='Quiet moves'?pool.filter(r=>r.f.ratio>=1.5&&Math.abs(priceMove(r))<.02&&quote(r.ticker)?.time.slice(0,10)===date).sort(byActivity):pool.sort(byActivity)
 el('pageTitle').textContent=savedOnly?'Saved stocks':query?'Search results':'Trending small caps'
 el('asOf').textContent=(savedOnly||query?'All sizes':group.length+' tracked companies · $100M–$2B')+' · Saved close Dec 21, 2026 · SEC '+db.asof+(Object.keys(personalQuotes).length?' · Latest personal trade '+stamp(Math.max(...Object.values(personalQuotes).map(z=>Date.parse(z.time)))):'')
 const top=group.slice().sort(sortMove),active=group.filter(r=>r.f.ratio)
 el('tiles').innerHTML=[['Quiet move',active.find(r=>r.f.ratio>=1.5&&Math.abs(priceMove(r))<.02&&quote(r.ticker)?.time.slice(0,10)===date)],['Top gainer',top.find(r=>priceMove(r)>0)],['Biggest decline',top.reverse().find(r=>priceMove(r)<0)]].map(([title,r],i)=>r?`<button class="panel tile" data-stock="${r.ticker}"><span>${title}</span><div><b>${r.ticker}</b> ${i?changeLabel(r):'<strong>'+multiple(r)+'</strong>'}</div>${mini(r)}</button>`:'').join('')
 el('tiles').hidden=!!query||savedOnly
 el('segments').innerHTML=['Trending','Gainers','Losers','Quiet moves','Insider buys'].map(k=>`<button data-modehome="${k}" aria-pressed="${k===marketMode}">${k}</button>`).join('')
 el('leaders').innerHTML=`<div class="stockRow colNames"><span>Company</span><span>Price</span><span>Day</span><span>Market cap</span><span>Volume history</span><span>Vs. usual</span><span></span></div>`+rows.map(r=>{
 const t=r.ticker,f=r.f,star=r.pref.star,z=quote(t)
 return `<div class=entry><button class=stockRow data-stock="${t}"><span class=company><i style="--h:${[220,160,265,21,334,195][r.cik%6]}">${t.slice(0,2)}</i><span><b>${t}</b><span>${esc(r.name)}</span></span></span><span title="${z?stamp(z.time):''}">${priceText(z?.last)}${personalQuotes[t]?'*':''}</span>${z?changeLabel(r):'—'}<span>${money(r.cap)}</span>${mini(r)}<span><em class="${f.ratio>=1.5?'hot':''}">${f.ratio?multiple(r):'—'}</em></span></button><button class="bookmark" data-save="${t}" aria-pressed="${!!star}" aria-label="Save ${t}">${star?'★':'☆'}</button></div>`
 }).join('')+(rows.length?'':'<p class=empty>'+(savedOnly&&!pool.length&&!query?'Tap a star on Discover to save a company.':'No matches. Try another filter or ticker.')+'</p>')
 el('ranking').textContent=({'Trending':'Ranked by unusual off-exchange volume.','Quiet moves':'At least 1.5× usual volume with a price move under 2% in the same session.','Insider buys':'Ranked by reported purchase dollars in the 30-day Form 4 window ending '+ownership.asof+'.'}[marketMode]||'Ranked by daily price change.')+' Bars show FINRA off-exchange volume through '+date+'. The multiple compares the latest session with the prior '+(dates.length-1)+' sessions’ median. '+(Object.keys(personalQuotes).length?'* Personal quote. ':'')+'Select any stock for scenarios and sources.'
 el('tiles').style.gridTemplateColumns='repeat('+el('tiles').childElementCount+',minmax(0,1fr))'
 const picks=group.map(r=>[r,buys(r)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,3)
 el('signalsToday').innerHTML='<h2>Insider buying</h2><p>Form 4 purchases · 30 days to '+esc(ownership.asof)+'</p>'+picks.map(([r,n])=>`<button class=sideRow data-stock="${r.ticker}" data-tab="owners"><b>${r.ticker}</b><strong>${usd0(n)}</strong><span>↗</span></button>`).join('')+(picks.length?'':'<p>No purchases found in this group.</p>')+'<p>Reported purchases can include private trades.</p>'
 el('outside').innerHTML='<h2>Trending on Stocktwits</h2><p>Across US listings · '+stamp(pulse.twits.asof)+'</p>'+((pulse.twits.small||[]).map(([t,name,cap,i])=>`<a class=sideRow target=_blank rel=noopener href="https://stocktwits.com/symbol/${encodeURIComponent(t)}"><span>#${Number(i)}</span><b title="${esc(name)}">${esc(t)}</b><span>${money(+cap)} ↗</span></a>`).join('')||'<p>No qualifying small caps in this snapshot.</p>')+'<p>Social rank among all trending symbols. Provider caps may differ.</p>'
}
function renderAir(){
 const data=Object.values(airportFeed.regions).map(({name,samples})=>({name,samples,time:samples.at(-1)[0]*1000,n:samples.at(-1)[1],jets:samples.at(-1)[2]})).sort((a,b)=>b.n-a.n)
 if(!data.length)return
 const latest=Math.max(...data.map(a=>a.time)),batch=data.filter(a=>latest-a.time<900000)
 const total=batch.reduce((s,x)=>s+x.n,0),jets=batch.reduce((s,x)=>s+x.jets,0)
 const label=(Date.now()-latest>5400000?'Older sample · ':'')+stamp(latest)
 el('flyCard').innerHTML=`<button data-sky class="sky"><svg viewBox="0 0 180 170" aria-hidden="true"><g fill="none" stroke="#668dff" opacity=".45">${[24,45,66,87].map(r=>'<circle cx="115" cy="75" r="'+r+'"/>').join('')}<path d="M115 0V170M0 75H180"/></g><path fill="#497aff55" d="M115 75L180 5V75Z"/><path fill="none" stroke="#98efff" stroke-dasharray="4 4" d="M4 122Q60 122 107 61"/><path fill="white" transform="translate(103 45) rotate(44 12 12)" d="M11 0h2l2 10 10 6v3l-10-3-1 8 4 3v2l-6-1-6 1v-2l4-3-1-8-10 3v-3l10-6Z"/><g fill="#66fdd4"><circle cx="80" cy="48" r="3"/><circle cx="156" cy="93" r="4"/><circle cx="130" cy="121" r="2"/></g></svg><span>FLIGHT TRACKER  ↗</span><b>${total} aircraft</b>${batch.length} regions · ${jets} business jet types<br><small>${label}</small></button>`
 el('airBody').innerHTML=`<div class=layout><div class=panel><h2>Aircraft in view</h2><p>${total} aircraft in the latest batch · ${label}</p>${data.map(a=>`<div class=airport><div><b>${esc(a.name)}</b><p>${stamp(a.time)}</p></div>${spark(a.samples.slice(-24).map(s=>s[1]))}<div><b>${a.n} aircraft</b><p>${a.jets} business jet types</p></div></div>`).join('')}<p>Bars show up to 24 samples. Counts include moving aircraft below 12,000 feet within 10 nautical miles of each selected point. Coverage varies. Samples may count the same aircraft repeatedly. Type codes alone cannot identify passengers, ownership or deals.</p></div><aside><div class=panel><h2>FAA airport alerts</h2><p>${esc(airportFeed.updated||'Time unavailable')}</p>${airportFeed.delays.map(([t,k,msg,len])=>`<div class=alert><b>${esc(t)} · ${esc(k)}</b><p>${esc(msg)} ${esc(len)}</p></div>`).join('')||'<p>No alerts available.</p>'}<a href="https://nasstatus.faa.gov/">FAA status ↗</a></div></aside></div>`
}
async function checkAir(manual=false){
 const note=el('airNote')
 if(manual)note.textContent='Checking saved observations…'
 try{
 const res=await fetch('https://raw.githubusercontent.com/GrantPaston123/QuietCapital/main/airports.json',{cache:'no-store',signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error()
 const v=await res.json()
 if(!v.regions||!Object.values(v.regions).every(r=>r.samples?.length&&r.samples.every(s=>s.length===3&&s.every(Number.isFinite))))throw Error()
 const latest=v=>Math.max(...Object.values(v.regions).map(r=>r.samples.at(-1)[0]))
 if(latest(v)>=latest(airportFeed)){airportFeed=v;renderAir();window.dispatchEvent(new Event('feedsready'))}
 note.textContent=manual?'Checked the latest published sample.':''
 }catch{note.textContent='Using saved observations. Update unavailable.'}
}
el('airRefresh').onclick=()=>checkAir(true)
renderAir();viewPage('today')
if(location.protocol==='https:'){checkAir();setInterval(()=>{if(!document.hidden)checkAir()},300000)}
el('bulkStop').onclick=()=>{keyVersion++;token='';el('bulkKey').value='';el('bulkNote').textContent='Stopped. Key cleared.'}
el('bulkStart').onclick=()=>refreshQuotes(false)
async function refreshQuotes(auto){
 if(el('bulkStart').disabled || (auto&&(!token||document.hidden||!el('autoQuotes').checked)))return
 const note=el('bulkNote'),btn=el('bulkStart')
 if(!auto)token=el('bulkKey').value.trim()||token
 el('bulkKey').value=''
 if(!token){note.textContent='Enter a personal key to refresh prices.';return}
 const version=++keyVersion,list=tradingData().filter(smallCap).sort(byActivity)
 btn.disabled=true
 let n=0,failed=0
 try{
 for(const r of list){
  if(version!==keyVersion||(auto&&(document.hidden||!el("autoQuotes").checked)))break
  note.textContent='Checking '+r.ticker+' · '+n+' updated out of '+list.length
  try{await requestTicker(r.ticker,version,!auto);n++;failed=0;renderHome()}
  catch(e){
    if(e.status===401||e.status===403){
     el('autoQuotes').checked=false
     note.textContent='Access denied. Check your Finnhub key and plan. Saved prices retained.'
     return
    }
    if(e.status===429){note.textContent='Rate limit reached. Saved prices retained. Wait before retrying.';return}
    if(++failed>=4)break
  }
  await new Promise(done=>setTimeout(done,1200))
 }
 if(version===keyVersion)note.textContent=n+' of '+list.length+' updated. '+(failed>=4?'Paused after four failed checks. Verify your key and limits. ':'')+'Other prices retain their saved timestamps.'
 }finally{btn.disabled=false;if(!auto)draw();else renderHome()}
}

setInterval(()=>refreshQuotes(true),60000)
