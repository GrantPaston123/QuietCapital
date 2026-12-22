// Independent sources remain separate from the model and from paper trading.
let deskMode='overview',flightRows=[],deskRefresh=false,deskError=''
const usd0=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})
const sourceLink=(url,label)=>'<a rel="noopener noreferrer" target="_blank" href="'+encodeURI(url).replaceAll('&','&amp;').replaceAll('"','%22')+'">'+esc(label)+' ↗</a>'
function insiders(t){
 const forms=ownership.rows.filter(x=>x.t===t),trades=forms.flatMap(x=>(x.trades||[]).map(([side,n,price,date,direct])=>({side,n,price,date,direct,x})))
 const buy=trades.filter(v=>v.side==='P'),sell=trades.filter(v=>v.side==='S')
 const amount=list=>list.reduce((a,v)=>a+v.n*v.price,0)
 const direct=buy.filter(v=>v.direct==='D'&&!v.x.plan)
 return {forms,buy,sell,spent:amount(buy),sold:amount(sell),count:new Set(direct.map(v=>v.x.id).filter(Boolean)).size,plans:forms.filter(v=>v.form.startsWith('SCHEDULE'))}
}
const jump=t=>'<button data-go="'+esc(t)+'">'+esc(t)+'</button>'
function chooseSignal(t){
 const r=db.rows.find(v=>v.ticker===t)
 if(!r)return
 el('instant').value=r.cik
 el('instant').dispatchEvent(new Event('change'))
}
function socialItem(k,t){
 const q=pulse[k]?.items?.[t]
 if(!q)return 'Not ranked'
 if(k==='twits')return '#'+q
 return q[1]+' mention'+(q[1]===1?'':'s')+(q[2]===null?'':' · prior '+q[2])
}
function smallDate(x){return x?.asof?stamp(x.asof):'Unavailable'}
function tape(r){
 const t=r.ticker,a=insiders(t),n=pulse['news-'+t],c=cases[t],target=targets[t],p=quote(t)?.last
 const radar=Object.keys(prices).filter(x=>db.rows.some(y=>y.ticker===x)).map(x=>({t:x,...insiders(x)}))
 const top=radar.filter(x=>x.buy.length).sort((a,b)=>b.count-a.count||b.spent-a.spent)
 const newsList=Object.entries(pulse).filter(([key])=>key.startsWith('news-')).flatMap(([key,x])=>x.items.map(([time,k,src,url])=>({time,k,src,url,t:key.slice(5)}))).filter(x=>/^https:\/\/news\.google\.com\/rss\/articles\/[\w?&=%.-]+$/.test(x.url))
 const shell=el('desk')
 const names={overview:'At a glance',owners:'Insiders & funds',buzz:'WallStreetBets',news:'News & rumors',analysts:'TipRanks',air:'Flight activity'}
 const item=(heading,copy)=>'<div class=signalItem><b>'+heading+'</b><p>'+copy+'</p></div>'
 const eventCard=(x,v)=>item(jump(x)+' '+esc(v.label),esc(v.day)+' · '+esc(v.text)+' '+sourceLink(v.url,'Primary source'))
 const badge=(k,v,d,mode)=>`<button class=signalBox data-mode="${mode}"><small>${k}</small><b>${v}</b><span>${d}</span></button>`
 const tabs=Object.entries(names).map(([key,name])=>'<button data-mode="'+key+'" aria-pressed="'+(deskMode===key)+'" class="'+(deskMode===key?'on':'')+'">'+name+'</button>').join('')
 const coverage=ownership.missing.includes(t)?'Some ownership documents failed. Totals incomplete.':''
 let body=''
 if(deskMode==='overview'){
 body=`<div class=signalStats>
 ${badge('Insider buys',a.spent?usd0(a.spent):'None matched',a.count+' direct lead filers · 30d','owners')}
 ${badge('Large owners',a.plans.length+' filings','13D and amendments · 90d','owners')}
 ${badge('WallStreetBets',socialItem('wsb',t).split(' ·')[0],'ApeWisdom · attention only','buzz')}
 ${badge('Analyst average',target?priceText(target[1]):'View source',target?target[0]+' analysts · 12 months':'No saved estimate','analysts')}
 </div>`
 if(c)body+=eventCard(t,c)
 if(a.buy.length){
  const cost=a.spent/a.buy.reduce((sum,v)=>sum+v.n,0)
  const cluster=a.count>=2?'Multiple buyers reported purchases':'Reported purchase price'
  body+=item(cluster,'Volume-weighted price paid · '+priceText(cost)+(p?' · The saved reference of '+priceText(p)+' is '+fmtReturn(p/cost-1)+' versus those buys.':'')+' Read the footnotes for joint reports and private deals. This comparison is not a price floor.')
 }
 if(a.count>=2&&pulse.wsb?.items?.[t]?.[1]<=3)body+=item('Several buyers, little discussion','Multiple direct filers bought within the 30-day scan, while the latest WSB count was three or fewer. These windows differ and sparse discussion is not evidence of upside.')
 if(a.sell.length)body+=item('Sales also appeared',usd0(a.sold)+' of priced sales in the window. A sale can reflect a trading plan, taxes or a block transaction.')
 if(!c&&!a.sell.length&&!a.buy.length)body+=item('No priced purchase or sale matched','Only qualifying transactions in the scanned filings are counted. No match does not rule out activity.')
 body+='<div class=row><b>Explore the 47-stock list</b><span class=sub>Includes micro-caps</span></div><div class=jumpbar>'+top.map(x=>jump(x.t)+' '+x.count+' buyer'+(x.count===1?'':'s')).join(' · ')+' · '+jump('PETS')+' offer · '+jump('WEN')+' rejection · '+jump('DIN')+' declined</div>'
 }else if(deskMode==='owners'){
 body='<div class=signalStats>'+badge('Purchases',usd0(a.spent),'Form 4 · code P','owners')+badge('Sales',usd0(a.sold),'Form 4 · code S','owners')+badge('Proposed sales',a.forms.filter(x=>x.form==='144').length,'Form 144 · not a sale','owners')+badge('Direct buyers',a.count,'Distinct first filers','owners')+'</div>'
 body+='<p>Window ends '+ownership.asof+'. Purchases include private and market transactions. Direct buyer count excludes indirect holdings and filings flagged for a 10b5-1 plan. Amounts include both. Awards, options and tax withholding are excluded. Joint reports can overlap. Check amendments separately.</p>'
 body+='<h3>Ownership timeline · '+esc(t)+'</h3>'
 const log=a.forms.slice().sort((x,y)=>y.accepted.localeCompare(x.accepted))
 for(const x of log){
 const link=sourceLink(x.url,x.form+' · '+stamp(x.accepted))
 if(x.topics)body+=item(esc(x.owner||'Reporting group')+(x.percent?' · '+esc(x.percent)+'% reported':''),link+' · First named party. '+(x.topics.length?'Item 4 mentions '+esc(x.topics.join(', '))+'. Keywords do not establish intent.':'Read Item 4 and earlier filings.'))
 else if(x.form==='144'||x.form==='4/A')body+=item(x.form==='144'?'Notice of proposed sale':'Amendment · review before using totals',link)
 else if(x.trades?.length)body+=item(esc(x.owner)+(x.co>1?' + co-filers':'')+' · '+esc(x.role),x.trades.map(([code,n,px,date,dir])=>esc(date)+' · '+(code==='P'?'Bought ':'Sold ')+fmt(n)+' at '+priceText(px)+' · '+usd0(n*px)+' · '+(dir==='D'?'Direct':dir==='I'?'Indirect':'Unknown')).join('<br>')+'<br>'+link+(x.plan?' · Trading plan flagged':''))
 }
 if(!log.some(x=>x.trades?.length||x.form!=='4'))body+='<p>No qualifying transactions or notices found.</p>'
 body+='<h3>Other large-owner disclosures</h3><div class=jumpbar>'+radar.filter(x=>x.plans.length).map(x=>jump(x.t)+' '+esc(x.plans.at(-1).owner)).join(' · ')+'</div><p>Schedule 13D covers qualifying owners, including funds, companies and individuals. Reported percentages can overlap and may have changed.</p>'
 }else if(deskMode==='buzz'){
 for(const [k,name,url] of [['wsb','r/WallStreetBets','https://apewisdom.io/wallstreetbets/'],['stocks','r/stocks','https://apewisdom.io/stocks/'],['twits','Stocktwits','https://stocktwits.com/']]){
 const x=pulse[k]
 const sorted=Object.entries(x?.items||{}).sort((a,b)=>k==='twits'?a[1]-b[1]:a[1][0]-b[1][0])
 body+=item(sourceLink(url,name)+' · '+esc(t)+' · '+socialItem(k,t),smallDate(x)+(x?.pages?' · '+x.read+'/'+x.pages+' pages checked':'')+'<br>Top names across the market · '+sorted.slice(0,6).map(([ticker,v])=>esc(ticker)+(k==='twits'?'':' ('+v[1]+')')).join(' · ')+'<br>Tracked matches · '+(sorted.filter(([ticker])=>prices[ticker]).map(([ticker])=>jump(ticker)).join(' ')||'None returned'))
 }
 body+='<p>Reddit counts from '+sourceLink('https://apewisdom.io/','ApeWisdom')+' compare the current mention count with the prior reading reported 24 hours earlier. A missing rank is not zero. Common words like LOVE or PLAY can produce false matches. Popularity does not reveal trade direction.</p>'+sourceLink('https://www.reddit.com/r/wallstreetbets/search/?restrict_sr=1&sort=new&q='+encodeURIComponent('$'+t),'Read recent WSB discussions')+' · '+sourceLink('https://stocktwits.com/symbol/'+t,'Stocktwits stream')
 }else if(deskMode==='news'){
 body='<p>Public sources only. A headline keyword may describe a denial, another company or an old event. Republishing the same story does not confirm it. No claim of beating a news outlet.</p>'
 body+='<h3>Company responses and public proposals</h3>'+Object.entries(cases).sort((a,b)=>b[1].day.localeCompare(a[1].day)).map(([x,v])=>eventCard(x,v)).join('')
 body+='<h3>Unverified headline matches · '+esc(t)+' first</h3><p>Last check for this company · '+smallDate(n)+'. '+(n?.items?.length?'':'No matching headline in this scan.')+'</p>'
 for(const x of newsList.sort((a,b)=>(b.t===t)-(a.t===t)||b.time.localeCompare(a.time)))body+=item(jump(x.t)+' '+esc(x.k),stamp(x.time)+' · '+sourceLink(x.url,x.src)+' · Keyword match only')
 }else if(deskMode==='analysts'){
 const u='https://www.tipranks.com/stocks/'+t.toLowerCase()+'/forecast'
 if(target){
 const [count,avg,hi,lo]=target
 body+='<div class=signalStats>'+[['Low',lo],['Average',avg],['High',hi]].map(([k,v])=>badge(k,priceText(v),p?fmtReturn(v/p-1)+' vs saved quote':'12 months','analysts')).join('')+badge('Coverage',count,'Analysts','analysts')+'</div>'
 body+=item('How much disagreement?', 'The high and low differ by '+priceText(hi-lo)+'. '+(count<3?'Very limited analyst coverage. ':'')+'Targets can lag new information and include no downside floor.')
 }else body+='<p>No saved analyst range for this company.</p>'
 body+='<p>'+sourceLink(u,'Open TipRanks')+' · Selected public 12-month estimates observed Dec 21, 2026. These are snapshots, not a live licensed feed.</p><div class=jumpbar>'+Object.keys(targets).map(jump).join(' ')+'</div>'
 }else{
 body='<h3>Fund travel · delayed monthly aggregates</h3><p>See Flight tracker for public regional counts. This separate company view uses your own data. Import licensed monthly counts by organization and market to compare the last completed month with the prior six. Neither passenger identities nor meetings can be inferred. Counts stay in this tab.</p><p>Use a JSON array with exactly these fields. One row per month, seven consecutive completed months per organization and ticker. Only broad market counts associated with a company are supported.</p><code>[{"ticker":"JILL","organization":"Example fund","month":"2025-01","count":2}]</code><p><input type=file id=airfile accept=".json" aria-label="Import monthly travel counts"> <button id=clearAir>Clear</button></p><p id=airNote role=status></p>'
 for(const f of flightRows)body+=item(jump(f.t)+' '+esc(f.name),esc(f.date)+' · '+f.last+' trips vs prior monthly median '+f.base+' · '+(f.base?(f.last/f.base).toFixed(1)+'×':'No nonzero baseline')+' · User supplied')
 body+=sourceLink('https://www.jetnet.com/products/jettrack','Commercial coverage information')
 }
 shell.innerHTML=`<div class="row"><h2>What’s brewing · ${esc(t)}</h2><button id=checkSignals>Check for updates</button></div><div class=deskNav>${tabs}</div><p class=deskStatus>SEC through ${ownership.asof} · WSB checked ${smallDate(pulse.wsb)} · News checked ${smallDate(n)} ${esc(coverage)} ${esc(deskError)}</p>${body}`
 shell.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{deskMode=b.dataset.mode;tape(r)})
 shell.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>chooseSignal(b.dataset.go))
 el('checkSignals').onclick=()=>updateSignals(true)
 if(el('airfile')){
 el('clearAir').onclick=()=>{flightRows=[];tape(r)}
 el('airfile').onchange=async e=>{
  try{const f=e.target.files[0];if(f.size>500000)throw Error();flightRows=airData(JSON.parse(await f.text()));tape(r)}
  catch{el('airNote').textContent='Check the format. Use seven consecutive completed months, unique rows and whole counts.'}
 }
 }
}
function airData(rows){
 const groups=new Map()
 if(!Array.isArray(rows)||!rows.length)throw Error()
 for(const x of rows){
 if(Object.keys(x).sort().join(',')!=='count,month,organization,ticker'||typeof x.ticker!=='string'||!Object.hasOwn(prices,x.ticker)||typeof x.organization!=='string'||!x.organization.trim()||x.organization.length>100||typeof x.month!=='string'||!/^20\d\d-(0[1-9]|1[0-2])$/.test(x.month)||x.month>=new Date().toISOString().slice(0,7)||!Number.isSafeInteger(x.count)||x.count<0)throw Error()
 const key=x.ticker+'|'+x.organization
 if(!groups.has(key))groups.set(key,[])
 groups.get(key).push(x)
 }
 return Array.from(groups.values(),a=>{
 a.sort((x,y)=>x.month.localeCompare(y.month))
 const ix=x=>12*Number(x.month.slice(0,4))+Number(x.month.slice(-2))
 if(a.length!==7||a.some((x,i)=>ix(x)-ix(a[0])!==i))throw Error()
 return {t:a[0].ticker,name:a[0].organization,last:a[6].count,date:a[6].month,base:median(a.slice(0,6).map(x=>x.count))}
 })
}
async function updateSignals(manual=false){
 if(deskRefresh)return
 deskRefresh=true
 if(el('checkSignals'))el('checkSignals').textContent='Checking…'
 const url='https://raw.githubusercontent.com/GrantPaston123/QuietCapital/main/'
 const fetchFile=async path=>{const res=await fetch(url+path,{cache:'no-store',signal:AbortSignal.timeout(18000)});if(!res.ok)throw Error();return res.json()}
 const [a,b]=await Promise.allSettled(['pulse.json','ownership.json'].map(fetchFile))
 let changed=false
 if(a.value?.wsb&&a.value?.stocks&&a.value?.twits)for(const [k,x] of Object.entries(a.value)){
  if(x.asof>(pulse[k]?.asof||'')&&x.items){pulse[k]=x;changed=true}
 }
 if(b.value?.asof>ownership.asof&&Array.isArray(b.value.rows)&&Array.isArray(b.value.missing)){ownership=b.value;changed=true}
 deskError=a.status==='rejected'||b.status==='rejected'?'Some feeds unavailable. Last saved data shown.':manual?(changed?'Updated.':'No newer data in repository.'):''
 deskRefresh=false
 const r=visible.find(r=>r.cik===chosen)
 if(changed)renderHome()
 if(r&&(manual||changed))tape(r)
}
