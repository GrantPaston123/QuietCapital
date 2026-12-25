(()=>{
'use strict'
const $=el, safe=esc, enc=encodeURIComponent, clock=()=>Date.now(), hours=d=>(clock()-Date.parse(d))/36e5
const when=d=>d&&Number.isFinite(Date.parse(d))?new Date(d).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'unavailable'
const num=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:1}), pctg=n=>(n*100).toFixed(1)+'%', cents=x=>+(x*100).toFixed(2)+'¢'
const link=(url,label)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`
let data={},filter='Rising',venue='Both venues',limit=6,count=12,stocks=[],books=[],loading=false,error=false
let saved={}
try{saved=JSON.parse(localStorage.getItem('qc.brief.1'))||{}}catch{}
function persist(){try{localStorage.setItem('qc.brief.1',JSON.stringify(saved));return true}catch{return false}}
function choices(id,current,change){
 for(let b of $(id).children){
  b.classList.toggle('active',b.textContent===current)
  b.setAttribute('aria-pressed',String(b.textContent===current))
  b.onclick=()=>{change(b.textContent);choices(id,b.textContent,change);paint()}
 }
}
const valid=t=>/^[A-Z][A-Z0-9.-]{0,8}$/.test(t)
function rankStocks(){
 const items=new Map()
 function add(t,name){
  if(!items.has(t))items.set(t,{t,name:name||t,score:0})
  return items.get(t)
 }
 const days=Object.keys(data.days||{}).sort(),today=days.at(-1),yesterday=days.at(-2)
 const comparable=days.length>1&&Date.parse(today)-Date.parse(yesterday)===86400000&&today===new Date().toISOString().slice(0,10)
 for(const r of tradingData())add(r.ticker,r.name).stock=r
 for(const [t,n,cap,rank] of pulse.twits?.small||[]){
  if(!valid(t))continue
  const x=add(t,n);x.tw=rank;x.cap=cap
  if(hours(pulse.twits.asof)<26)x.score+=3
 }
 let mentions=data.mentions
 if(!mentions){
  const src=[pulse.wsb,pulse.stocks].filter(Boolean).sort((a,b)=>Date.parse(b.asof)-Date.parse(a.asof))[0]
  if(src)mentions={at:src.asof,rows:Object.fromEntries(Object.entries(src.items).map(([t,[,n,p]])=>[t,[n,p,t]])),fallback:true}
 }
 for(const [t,[n,p,name]] of Object.entries(mentions?.rows||{})){
  if(!valid(t))continue
  const x=add(t,name.replaceAll('&amp;','&'))
  Object.assign(x,{n,p,at:mentions.at,fallback:mentions.fallback})
  x.up=!/\b(ETF|ETN|fund)\b/i.test(name)&&p!=null&&n>=5&&n>=2*p&&hours(x.at)<26
  x.newDay=x.up&&comparable&&data.days[today].includes(t)&&!data.days[yesterday].includes(t)
  if(x.up&&t.length<=2)x.ambiguous=true
  if(x.up)x.score+=Math.min(6,Math.log2((n+1)/(p+1)))+Math.min(2,n/50)
 }
 for(const [t,[views,base,date,page]] of Object.entries(data.wiki?.rows||{})){
  if(!valid(t)||!base)continue
  const x=add(t),day=date.slice(0,4)+'-'+date.slice(4,6)+'-'+date.slice(6)
  Object.assign(x,{views,base,day,page})
  x.read=hours(day)<96&&views>=30&&views/base>=1.5
  if(x.read)x.score+=Math.min(5,views/base)
 }
 for(const [id,name] of Object.entries(saved)){
  if(id.startsWith('s:')&&name&&valid(id.slice(2)))add(id.slice(2),typeof name==='string'?name:id.slice(2))
 }
 for(const [t,x] of items){
  const analysts=targets[t]?.[0]
  x.quiet=x.score>0&&analysts!=null&&analysts<=3
  if(x.quiet)x.score+=1
  if(x.score&&x.stock?.f.ratio>=1.5&&hours(Object.keys(volume).sort().at(-1))<100)x.score+=1
 }
 return [...items.values()].sort((a,b)=>b.score-a.score||(b.n||0)-(a.n||0))
}
function why(x){
 let lines=[]
 if(x.n!=null)lines.push(`${num(x.n)} ${x.fallback?'forum':'Reddit'} mention${x.n===1?'':'s'}${x.p!=null?' vs '+num(x.p)+' a day earlier':''} · ${when(x.at)}`)
 if(x.tw)lines.push('#'+x.tw+' on Stocktwits · '+when(pulse.twits.asof))
 if(x.views!=null)lines.push(num(x.views)+' Wikipedia views vs '+num(x.base)+' typical · '+x.day)
 if(x.read&&!x.up)lines.unshift(lines.pop())
 else if(x.tw&&!x.up)lines.sort((a,b)=>Number(b.startsWith("#"))-Number(a.startsWith("#")))
 return lines
}
const pinned=x=>x.stock?x.stock.pref.star:!!saved['s:'+x.t]
// Plain-language profiles. Scenarios are conditional and never used as ranking inputs.
const profiles={
 GPRO:'Makes action cameras and sells video subscriptions.',
 AGI:'Mines and sells gold.',EU:'Produces uranium used to fuel nuclear power plants.',RR:'Builds robots that serve food, clean and move supplies.',ES:'Delivers electricity and natural gas to homes and businesses.',ASTS:'Builds satellites that connect directly to ordinary cell phones.',RKLB:'Launches rockets and builds satellites and spacecraft parts.',IREN:'Runs data centers for AI computing and Bitcoin mining.',IQ:'Runs a video streaming service in China.',NBIS:'Rents computing power to companies building AI.',IBKR:'Runs an online brokerage where people buy and sell investments.',IONQ:'Develops quantum computers and networking equipment.',API:'Supplies software for live video and voice calls inside apps.',RDDT:'Runs online communities and makes money from ads and data licensing.',INFQ:'Builds quantum computers, sensors and highly precise clocks.',
 NUAI:'Develops sites with power for large data centers.',CMPS:'Develops treatments for mental health conditions.',BHVN:'Develops medicines for brain and immune system disorders.',XIFR:'Owns energy projects, including wind and solar farms.',
 BJRI:'Runs BJ’s restaurants and brewhouses.',PLOW:'Makes snowplows and equipment for work trucks.',KELYA:'Connects employers with temporary and full-time workers.',TTEC:'Runs customer support services for businesses.',LAKE:'Makes protective clothing for workers and firefighters.',GIII:'Designs and sells clothing for fashion brands.',RGR:'Makes firearms.',HCSG:'Provides cleaning and dining services to care facilities.',HELE:'Sells household, beauty and personal care products.',BGS:'Sells packaged foods through grocery stores.',JACK:'Operates and franchises fast-food restaurants.',THRY:'Sells software that helps small businesses manage customers.',PETS:'Sells pet medicines and supplies online.',CHGG:'Offers online study help to students.',AMCX:'Runs TV channels and streaming services.',BKE:'Sells jeans and casual clothing.',CENT:'Sells garden and pet supplies.',HURN:'Helps hospitals, universities and companies improve operations.',DFIN:'Helps companies prepare financial reports and filings.',CAL:'Makes and sells shoes through brands and stores like Famous Footwear.',GCO:'Sells shoes through stores including Journeys.',SHOO:'Designs and sells shoes and accessories.',DBI:'Sells footwear through DSW and other brands.',FLWS:'Delivers flowers and gifts.',JILL:'Sells women’s clothing.',TLYS:'Sells casual clothing and shoes.',ZUMZ:'Sells skate gear, shoes and clothing.',LOVE:'Sells modular sofas and oversized chairs.',HVT:'Sells home furniture.',CRI:'Sells baby and children’s clothing.',COCO:'Sells coconut water and other drinks.',FIZZ:'Makes sparkling water and soft drinks.',CBRL:'Runs roadside restaurants and gift shops.',WEN:'Runs and franchises Wendy’s restaurants.',DIN:'Owns restaurant brands including IHOP and Applebee’s.',PLAY:'Runs restaurants with arcades and games.',PZZA:'Sells pizza through company and franchise locations.',BLMN:'Owns restaurant brands including Outback Steakhouse.',CAKE:'Runs restaurants including The Cheesecake Factory.',BROS:'Runs drive-through coffee shops.',SHAK:'Sells burgers and shakes.',SG:'Sells salads and bowls through fast-casual restaurants.',KRUS:'Runs conveyor-belt sushi restaurants.',NDLS:'Runs restaurants serving noodles and pasta.',LOCO:'Runs and franchises grilled chicken restaurants.',BOOT:'Sells boots, workwear and western clothing.',
 AAPL:'Sells iPhones, Macs and digital services.',NVDA:'Designs chips used for AI and gaming.',TSLA:'Makes electric cars and energy storage systems.',AMZN:'Runs online stores and cloud computing services.',MSFT:'Sells business software and cloud computing services.',META:'Runs Facebook and Instagram and sells advertising.',GOOG:'Runs Google Search and YouTube and sells ads.',GOOGL:'Runs Google Search and YouTube and sells ads.',AMD:'Designs computer processors and graphics chips.',MU:'Makes memory chips.',PLTR:'Sells software that helps organizations analyze data.',HOOD:'Runs an investing and trading app.',NFLX:'Sells streaming subscriptions and advertising.',COIN:'Runs a cryptocurrency exchange.'
}
const paths=[
 ['AGI EU','Higher prices for the material it mines could boost profits.','Mining costs could rise faster than the selling price.'],
 ['RR','A customer could expand a small robot trial into a large order.','A trial could end without more orders.'],
 ['RKLB ASTS','A successful launch could help secure more contracts.','A failed launch or a delay could cost money and customers.'],
 ['CMPS BHVN','Strong results in a drug study could bring a treatment closer to approval.','A safety problem or a failed study could stop development.'],
 ['NUAI IREN NBIS','New customers could sign long contracts for computing capacity.','Power or construction costs could make those contracts less profitable.'],
 ['IONQ INFQ','A customer could place a large order for the technology.','The technology could take longer than expected to earn money.'],
 ['ES XIFR','New power projects could bring in more money.','Higher borrowing costs could eat into profits.'],
 ['IBKR HOOD COIN','More customers trading could raise revenue.','A slowdown in trading could cut revenue.'],
 ['IQ NFLX AMCX','More paying viewers could lift sales.','Viewers could cancel while new shows get more expensive.'],
 ['RDDT META GOOG GOOGL','Advertisers could spend more to reach users.','Traffic could grow without much extra ad revenue.'],
 ['BJRI JACK CBRL WEN DIN PLAY PZZA BLMN CAKE BROS SHAK SG KRUS NDLS LOCO','More visits to existing locations could lift profits.','Fewer visits or higher food costs could hurt profits.'],
 ['LOVE HVT JILL TLYS ZUMZ DBI CRI BOOT GCO SHOO CAL BKE GIII','Shoppers could buy more at full price.','Stores might need big discounts to clear unsold products.'],
 ['API THRY CHGG PLTR MSFT','More customers could sign up or renew their plans.','Customers could switch to a cheaper service.'],
 ['NVDA AMD MU','Orders for chips could beat expectations.','Customers could cut orders or switch suppliers.']
]
const dayName=d=>new Date(d).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
function recent(d,h){return hours(d)>=0&&hours(d)<h}
function plain(x){
 const ratio=x.stock?.f.ratio||0,date=Object.keys(volume).sort().at(-1)
 const facts=[],talk=x.fallback?'Forum':'Reddit',buy=x.stock&&recent(ownership.asof,168)&&insiders(x.t).spent
 const more=x.p!=null&&x.n>=5&&x.n>=1.25*x.p&&recent(x.at,26)
 if(ratio>=1.5&&recent(date,100))facts.push('On '+dayName(date)+', about '+num(ratio)+' times the usual number of shares traded outside the main exchanges.')
 if(x.read)facts.push('Its Wikipedia page got '+Math.round(100*(x.views/x.base-1))+'% more views than usual on '+dayName(x.day)+'.')
 if(more)facts.push(talk+' mentions rose from '+num(x.p)+' to '+num(x.n)+' in a day.')
 if(x.tw&&recent(pulse.twits.asof,26))facts.push('It ranked #'+x.tw+' on Stocktwits, where investors discuss stocks.')
 if(buy)facts.push('Company insiders reported buying '+usd0(buy)+' of shares in the 30 days through '+dayName(ownership.asof)+'.')
 if(x.p>x.n&&recent(x.at,26)&&facts.length)facts.push(talk+' mentions fell from '+num(x.p)+' to '+num(x.n)+'.')
 return facts
}
const storyTopics={'Deal language':'a possible deal','Financial stress':'money problems','Capital changes':'funding or debt','Control or leadership':'changes in leadership or ownership','Outlook change':'a change in the company’s forecast','Unconfirmed discussion':'unconfirmed reports'}
function stockStory(x){
 const g=x.t==='GPRO'&&recent('2026-12-25',24*14)
 const feed=pulse['news-'+x.t]
 const reports=(feed?.items||[]).filter(([d,k,src,u])=>recent(d,168)&&storyTopics[k]&&typeof u==='string'&&/^https:\/\/news\.google\.com\/rss\/articles\/[\w?=&-]+$/.test(u))
 const count=new Set(reports.map(r=>r[2])).size
 const topics=[...new Set(reports.map(r=>storyTopics[r[1]]))].slice(0,2).join(' and ')
 const facts=plain(x)
 const context=g?'GoPro agreed to merge with Starman Optical. Nasdaq also warned GoPro that its share price stayed below $1 too long. The warning didn’t stop trading.':''
 const news=count?('Our scan found '+count+(count===1?' publisher':' publishers')+' with headlines about '+topics+' in the past week.'):''
 const scenarios=paths.find(([tickers])=>tickers.split(' ').includes(x.t))
 const up=g?'If the merger gets closer to closing, more investors may want shares.':scenarios?.[1]||'The company could report stronger sales or profits than investors expected.'
 const down=g?'If the deal falls apart, GoPro could struggle to pay its bills.':scenarios?.[2]||'If the excitement fades or sales disappoint, buyers may pull back.'
 const links=reports.map(([d,k,src,u])=>link(u,safe(src)+' · '+dayName(d))).join(' · ')
 const verified=g?link('https://investor.gopro.com/press-releases/press-release-details/2026/GOPRO-ENTERS-INTO-DEFINITIVE-AGREEMENT-TO-MERGE-WITH-STARMAN-OPTICAL-INC-/default.aspx','Merger announcement')+' · '+link('https://www.sec.gov/Archives/edgar/data/1500435/000162828026080657/gpro-20261215.htm','Nasdaq notice')+' · '+link('https://www.digitalcameraworld.com/cameras/action-cameras/gopro-is-at-risk-of-bankruptcy-and-stock-market-delisting-if-a-merger-doesnt-go-through-in-january','Deal risks'):''
 return {g,context,news,up,down,links,verified,facts}
}
function stockCard(x,i){
 const r=x.stock,z=quote(x.t),s=stockStory(x),profile=profiles[x.t],q=s.facts.length
 const reason=q?s.facts.join(' '):pinned(x)?'You saved it. No recent jump stands out in the data we track.':'This is a search result. We haven’t picked up a recent jump in activity.'
 const newsLink=link('https://finance.yahoo.com/quote/'+enc(x.t)+'/news/','Latest news')
 const slug='card-'+x.t
 const wrong=x.ambiguous||x.t==='AGI'||x.t==='API'
 return `<article class="sheet simpleStock">
 <div class="lineup"><div><b class="stockName">${x.t}</b> &nbsp; ${x.newDay?'<span class="tag">New today</span>':s.g?'<span class="tag warn">Merger news</span>':''}</div>
 <button class="pin" aria-label="Save ${x.t}" aria-pressed="${!!pinned(x)}" data-pin="${i}">${pinned(x)?'★':'☆'}</button></div>
 <h3>${safe(x.name)}</h3>${profile?'<p>'+safe(profile)+'</p>':link('https://finance.yahoo.com/quote/'+enc(x.t)+'/profile/','What this company does')}
 <div class="qcWhy"><b>Why it’s here</b><p>${safe(reason)}</p>
 ${wrong?'<p><b>Check the posts.</b> This ticker can mean something else, so the count may be too high.</p>':''}</div>
 ${s.context?'<p><b>What happened · Dec 25, 2026</b><br>'+s.context+'</p>':''}
 ${s.news?'<p>'+safe(s.news)+'</p>':!s.context&&q?'<p>We haven’t verified what started the interest.</p>':''}
 ${q||s.g?`<div class="qcWhat"><p><b>Could rise</b> · ${safe(s.up)}</p><p><b>Could fall</b> · ${safe(s.down)}</p></div>`:''}
 <details data-story="${slug}"><summary>See the numbers &amp; sources</summary>
 ${s.verified?'<p>'+s.verified+'</p>':''}
 ${s.links?'<p>Headlines matched by keywords. They may cover the same story.</p><p>'+s.links+'</p>':''}
 ${why(x).map(l=>'<p>'+safe(l)+'</p>').join('')}
 ${x.quiet?'<p>Our Dec 21 sample included '+targets[x.t][0]+(targets[x.t][0]===1?' analyst.':' analysts.')+'</p>':''}
 ${r?.f.ratio?'<p>FINRA compares trading outside the main exchanges with the previous 30 sessions. More trades alone don’t tell us which way the price will move.</p>':''}
 ${z?'<p>Saved price · '+priceText(z.last)+' · '+when(z.time)+'</p>':''}
 ${x.page?link('https://en.wikipedia.org/wiki/'+enc(x.page),'Wikipedia')+' · ':''}${link('https://www.reddit.com/search/?q='+enc('$'+x.t)+'&sort=new','Read posts')}</details>
 <div class="lineup"><button class="jump" data-qctape="${x.t}">Chart ↗</button>${newsLink}
 ${r?`<button class="jump" data-look="${i}">Research →</button>`:''}
 <button class="jump" data-range="${i}">±5% &amp; 10%</button></div></article>`
}
let rankMode='Stocks',ticker='',period='24H'
const ranges={'24H':['1D','1d|5'],'5D':['5D','5d|15'],'1M':['1M','1m|60'],'3M':['3M','3m|1D'],'6M':['6M','6m|1D'],'1Y':['12M','12m|1D'],'5Y':['60M','60m|1W']}
function topStocks(){
 const volumeDay=Object.keys(volume).sort().at(-1)
 const recent=(d,h)=>hours(d)>=0&&hours(d)<h
 return stocks.map(x=>{
  const reasons=[],ratio=x.stock?.f.ratio||0
  if(!valid(x.t)||/\b(ETF|ETN|fund)\b/i.test(x.name))return null
  if(recent(x.at,26)&&x.n>=5&&x.p!=null&&x.n>=1.25*x.p)reasons.push('More mentions')
  if(x.tw&&recent(pulse.twits.asof,26))reasons.push('Trending')
  if(x.read)reasons.push('More readers')
  if(recent(volumeDay,100)&&ratio>=1.5)reasons.push('Unusual volume')
  if(x.stock&&recent(ownership.asof,168)&&insiders(x.t).spent>0)reasons.push('Insider buying')
  if(!reasons.length)return null
  return {x,reasons,weight:100*reasons.length+x.score+Math.min(2,recent(volumeDay,100)?ratio/5:0)}
 }).filter(Boolean).sort((a,b)=>b.weight-a.weight||a.x.t.localeCompare(b.x.t)).slice(0,15)
}
function topBooks(){
 const tier=x=>x.edge?2:x.move<=.100001?1:0
 const seen=new Set()
 return books.filter(x=>x.dip||x.edge).sort((a,b)=>tier(b)-tier(a)||a.gap-b.gap||b.v-a.v).filter(x=>{
 const id=x.src+':'+x.id
 if(seen.has(id))return false
 seen.add(id);return true
 }).slice(0,15)
}
function shortlist(){
 const equities=rankMode==='Stocks', rows=equities?topStocks():topBooks()
 $('qcRule').textContent=equities?'Stocks rank higher when several things change at once. The top spot means more reasons to look, not a better chance of making money.':'Your saved estimates first, then tight spreads with 5–10% back to a prior price. A dip may be permanent.'
 $('qcPicks').innerHTML=rows.map((r,i)=>{
 const label=equities?r.reasons.join(' + '):r.edge?'Below your estimate':pctg(r.move)+' back to previous price'
 return `<div><div class="rank"><b>${String(i+1).padStart(2,'0')}</b>${safe(label)}</div>${equities?stockCard(r.x,stocks.indexOf(r.x)):bookCard(r)}</div>`
 }).join('')||'<p>No fresh matches. Check again after the next scan.</p>'
 $('qcFast').innerHTML=topStocks().slice(0,7).map(({x})=>`<button data-qctape="${x.t}">${x.t}</button>`).join('')
 $('qcChoices').innerHTML=stocks.filter(x=>valid(x.t)).map(x=>`<option value="${x.t}">${safe(x.name)}</option>`).join('')
}
function drawTape(){
 const t=ticker.split(':').at(-1),x=stocks.find(r=>r.t===t)
 const symbol=ticker.includes(':')?ticker:prices[t]?.exchange?prices[t].exchange+':'+t:t
 const [span,range]=ranges[period]
 $('qcChartTitle').textContent=symbol+(x&&x.name!==t&&!ticker.includes(':')?' · '+x.name:'')
 $('qcPeriods').innerHTML=Object.keys(ranges).map(k=>`<button data-qcperiod="${k}" class="${k===period?'active':''}" aria-pressed="${k===period}">${k}</button>`).join('')
 $('qcLinks').innerHTML=link('https://www.tradingview.com/chart/?symbol='+enc(symbol),'Open TradingView')+link('https://finance.yahoo.com/quote/'+enc(t)+'/chart/','Yahoo chart')+(x?.stock&&!ticker.includes(':')?`<button data-look="${stocks.indexOf(x)}" class="jump">Research ${t} →</button>`:'')
 $('qcChartNote').textContent='Loading '+period+' · '+symbol
 const config={symbols:[[symbol+'|'+span]],dateRanges:[range],chartOnly:false,locale:'en',width:'100%',height:'100%',autosize:true,colorTheme:'light',showVolume:false,showMA:false,hideDateRanges:true,hideMarketStatus:false,hideSymbolLogo:false,scalePosition:'right',scaleMode:'Normal',valuesTracking:'1',changeMode:'price-and-percent',chartType:'area',lineColor:'#007660',topColor:'rgba(0,145,100,0.23)',bottomColor:'rgba(0,145,100,0.01)',lineWidth:2}
 const frame=document.createElement('iframe')
 frame.title=symbol+' price history '+period
 // Keep third-party code on TradingView's own origin, outside the app's saved plans.
 frame.referrerPolicy='strict-origin-when-cross-origin'
 frame.src='https://www.tradingview-widget.com/embed-widget/symbol-overview/?locale=en#'+enc(JSON.stringify({...config,utm_source:location.hostname,utm_medium:'widget_new',utm_campaign:'symbol-overview'}))
 frame.onload=()=>{if(frame.isConnected)$('qcChartNote').textContent='Chart by TradingView · '+period+' · If the chart is unavailable or shows a different listing, check the ticker and use a link below.'}
 $('qcChart').replaceChildren(frame)
}
function openTape(raw){
 const key=raw.trim().toUpperCase()
 if(!/^(?:[A-Z0-9]{1,12}:)?[A-Z][A-Z0-9.-]{0,9}$/.test(key)){
 $('qcTicker').setCustomValidity('Use a ticker such as GPRO or NASDAQ:GPRO.');$('qcTicker').reportValidity()
 return
 }
 ticker=key;$('qcTicker').value=key;$('qcTicker').setCustomValidity('')
 viewPage('tapeView');drawTape()
}
$('qcTicker').oninput=()=>$('qcTicker').setCustomValidity('')
$('qcSymbolForm').onsubmit=e=>{e.preventDefault();openTape($('qcTicker').value)}
$('qcReload').onclick=drawTape
$('qcPeriods').onclick=e=>{if(e.target.dataset.qcperiod){period=e.target.dataset.qcperiod;drawTape()}}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-qctape],[data-view="tapeView"]')
 if(b)openTape(b.dataset.qctape||ticker||topStocks()[0]?.x.t||'GPRO')
})
choices('qcRankBy',rankMode,v=>rankMode=v)
$('pounce').onclick=handle
$('qcLinks').onclick=e=>{if(e.target.hasAttribute('data-look')){deskMode='overview';chooseSignal(ticker.split(':').at(-1));viewPage('research')}}

function stockMath(x){
 const d=$('peek'),z=quote(x.t)
 d.innerHTML=`<div class="lineup"><small>${x.t} · Price scenarios</small><button id="qcClosePlan">Close ×</button></div>
 <h2>${safe(x.name)}</h2><p>These are hypothetical price moves in either direction. Attention alone cannot predict the next move.</p>
 <label>Starting share price ($) <input type="number" step="any" min="0" id="qcStartPrice" placeholder="Enter a quote"></label>
 <p>${z?'Initial price from '+when(z.time)+'. ':''}${link('https://finance.yahoo.com/quote/'+enc(x.t)+'/','Check latest price')}</p><div id="qcRanges" class="math"></div>
 <p>Before taxes and fees. Losses can exceed 10%.</p>`
 $('qcClosePlan').onclick=()=>d.close()
 const field=$('qcStartPrice')
 field.value=z?.last||''
 field.oninput=()=>{
 const price=Number(field.value)
 $('qcRanges').innerHTML=price>0?[10,5,0,-5,-10].map(n=>'<div class="lineup"><span>'+(n>0?'+':'')+n+'%</span><b>$'+(price*(1+n/100)).toFixed(price<1?4:2)+'</b></div>').join(''):'Enter a positive price to compare outcomes.'
 }
 field.oninput();d.showModal()
}
function showStocks(){
 const q=$('dailySearch').value.trim().toLowerCase()
 const pool=stocks.filter(x=>q?(x.name+' '+x.t).toLowerCase().includes(q):filter==='Saved'?pinned(x):filter==='Readers'?x.read:filter==='Under the radar'?x.quiet:filter==='New today'?x.newDay:x.score>0).sort((a,b)=>q?Number(b.t.toLowerCase()===q)-Number(a.t.toLowerCase()===q):0)
 $('stockFeed').innerHTML=pool.slice(0,limit).map(x=>stockCard(x,stocks.indexOf(x))).join('')||'<p class="sheet">'+(filter==='New today'&&!q?'New means doubled mentions today but not yesterday (UTC). Two daily scans are needed. No matches yet.':filter==='Saved'&&!q?'Tap a star to keep a ticker here.':'No matches in the available data. Try another filter or search.')+'</p>'
 $('moreStocks').hidden=pool.length<=limit
}
function rankBooks(){
 const rows=[]
 for(const src of ['Kalshi','Polymarket']){
  for(const r of data[src]?.rows||[]){
   if(!(r.a>r.b&&r.a<1&&r.b>0))continue
   for(const side of ['YES','NO']){
    const a=side==='YES'?r.a:1-r.b,b=side==='YES'?r.b:1-r.a
    const ref=r.prev==null?null:side==='YES'?r.prev:1-r.prev
    const key=src+':'+r.id+':'+side,plan=saved[key],age=hours(r.seen)
    const fresh=age>=0&&age<.5&&hours(r.end)<0
    const gap=(a-b)/a,move=ref==null?null:ref/a-1
    const liquid=fresh&&gap<=.030001&&r.v>=1000&&a>=.1&&a<=.90&&hours(r.end)<-1
    const dip=liquid&&move>=.049999&&move<=.30
    const edge=liquid&&plan&&+plan.score>=8&&plan.event&&plan.fair/100>=a*1.05
    rows.push({...r,a,b,side,src,ref,key,plan,fresh,gap,move,liquid,dip,edge})
   }
  }
 }
 return rows.sort((x,y)=>Number(!!y.edge)-Number(!!x.edge)||Number(y.dip)-Number(x.dip)||Number(y.fresh)-Number(x.fresh)||y.v-x.v)
}
const details=x=>x.src==='Kalshi'?'https://external-api.kalshi.com/trade-api/v2/markets/'+enc(x.id):'https://polymarket.com/'+(x.slug?'event/'+enc(x.slug)+'/':'market/')+enc(x.market)
const refLabel=x=>x.src==='Kalshi'?'Previous trade price':'Estimated price 24h ago'
const volumeLabel=x=>num(x.v)+(x.src==='Kalshi'?' contracts':' USD')+' in 24h'
function bookCard(x){
 return `<article class="sheet"><div class="lineup"><small>${x.src} · ${x.side}</small><span class="tag ${x.fresh?'':'warn'}">${!x.fresh?'Outdated':x.edge?'Below your estimate':x.dip?'Price dip':x.liquid?'Active':'Check liquidity'}</span></div>
 <h3>${safe(x.title)}</h3>${x.src==='Kalshi'?'<small>'+safe(x.id)+'</small>':''}
 ${x.plan?'<p>'+safe(x.plan.event||'Saved')+' · '+safe(x.plan.review||'No review date')+(x.fresh&&x.plan.target&&x.b*100>=Number(x.plan.target)?' · Bid reached target':'')+'</p>':''}<div class="lineup"><b>Buy ${cents(x.a)}</b><b>Sell ${cents(x.b)}</b><span>Gap ${pctg(x.gap)}</span></div>
 <p>${x.ref?`${refLabel(x)} · ${cents(x.ref)}${x.dip?' (+'+pctg(x.move)+' to return)':''}<br>`:''}${volumeLabel(x)} · Checked ${when(x.seen)}</p>
 <div class="lineup"><button class="jump" data-book="${books.indexOf(x)}">See the math →</button><span>Ends ${when(x.end)}</span></div></article>`
}
function showBooks(){
 const q=$('lookup').value.toLowerCase().trim(),sort=$('bookSort').value,side=$('outcome').value
 let pool=books.filter(x=>(venue==='Both venues'||x.src===venue)&&(side==='Both sides'||side===x.side)&&(x.title+' '+x.id).toLowerCase().includes(q))
 if(sort==='5–10% to prior price')pool=pool.filter(x=>x.dip&&x.move<=.100001)
 if(sort==='Price dips')pool=pool.filter(x=>x.dip)
 if(sort==='Below my estimate')pool=pool.filter(x=>x.edge)
 if(sort==='My plans')pool=pool.filter(x=>x.plan)
 if(sort==='Most active')pool.sort((x,y)=>Number(y.fresh)-Number(x.fresh)||y.v-x.v)
 if(sort==='Ending soon')pool=pool.filter(x=>x.fresh).sort((x,y)=>Date.parse(x.end)-Date.parse(y.end))
 $('coverage').textContent=['Kalshi','Polymarket'].map(k=>{
 const d=data[k];return d?k+' · '+num(d.count)+' scanned'+(d.complete?'':' (partial)')+' · '+num(d.rows.length)+' shown · '+when(d.at):k+' unavailable'
 }).join('  /  ')+' · '+pool.length+' matching sides. Volume units differ. Prices older than 30 minutes are excluded from dips. A past price is not fair value.'
 $('contracts').innerHTML=pool.slice(0,count).map(bookCard).join('')||'<div class="sheet"><b>No matching contracts</b><p>Try Most active, clear the search, or open the championship tracker below. Below my estimate needs a saved catalyst, conviction of 8+ and a fair price at least 5% above the ask.</p><button id="resetPool">See active markets</button></div>'
 $('moreBooks').hidden=pool.length<=count
 $('bookFeed').innerHTML=books.filter(x=>x.dip||x.edge).slice(0,2).map(bookCard).join('')||'<div class="sheet"><h3>No qualifying dips right now</h3><p>We skip old quotes and wide gaps between buy and sell prices. Check the full list for coverage.</p><button class="jump" id="browse">Browse markets →</button></div>'
}
function peek(x){
 const dialog=$('peek')
 dialog.innerHTML=`<div class="lineup"><small>${x.src} · ${x.side} · Paper plan</small><button id="qcClosePlan">Close ×</button></div><h2>${safe(x.title)}</h2>
 <p>${x.fresh?'Snapshot':'Outdated snapshot'} · ${when(x.seen)} · ${link(details(x),'Source & rules')}</p>
 <div class="math"><b>Buy at ${cents(x.a)} · Sell now at ${cents(x.b)}</b>
 <p>Selling immediately would lose ${pctg(x.gap)} before fees. A losing contract can cost your entire stake.</p>
 ${[5,10].map(n=>'<b>+'+n+'%</b> needs a buyer at '+(x.a*(1+n/100)>1?'more than $1 (impossible)':cents(Math.ceil(x.a*(1+n/100)*10000-1e-8)/10000))+'<br>').join('')}
 <p>Illustrations before fees, available size and price increments. A return to an old price is never assured. NO prices are inferred from YES.</p></div>
 <form id="plan2"><label class="full">What news could move this price?<input name="event" maxlength="130" placeholder="A game, ruling or data release"></label>
 <label>Review on<input name="review" type="date"></label><label>Conviction / 10<input name="score" type="number" min="1" max="10"></label>
 <label>My fair price ¢<input name="fair" type="number" min="0" max="100" step="any"></label><label>Exit target ¢<input name="target" type="number" min="0" max="100" step="any"></label>
 <label>Entry ¢<input name="entry" type="number" min=".01" max="100" step="any"></label><label>Round-trip costs ¢ / share<input name="cost" type="number" min="0" step="any" placeholder="Optional"></label>
 <div id="net" class="full"></div><button type="submit">Save locally</button><button id="drop" type="button">Remove</button></form><p id="response">Saved in this browser only. Check the exact rules and order book before acting.</p>`
 const form=$('plan2')
 for(const field of form.elements)if(field.name)field.value=x.plan?.[field.name]??(field.name==='entry'?+(100*x.a).toFixed(3):'')
 $('qcClosePlan').onclick=()=>dialog.close()
 form.oninput=()=>{
 const {entry,target,cost,fair}=Object.fromEntries(new FormData(form))
 $('net').textContent=(fair?'Your estimate minus ask: '+cents(fair/100-x.a)+' · ':'')+(entry>0&&target?'At target: '+pctg((target-entry-Number(cost))/entry)+(cost?' after entered costs':' before fees'):'')
 }
 form.oninput()
 function write(remove){
 if(remove)delete saved[x.key]
 else saved[x.key]={...Object.fromEntries(new FormData(form)),title:x.title}
 if(!persist()){$('response').textContent='Storage unavailable.';return}
 dialog.close();paint()
 }
 form.onsubmit=e=>{e.preventDefault();write(false)}
 $('drop').onclick=()=>write(true)
 dialog.showModal()
}
function paint(){
 const expanded=[...document.querySelectorAll('details[data-story][open]')].map(d=>[d.closest('#qcPicks')?'qcPicks':'stockFeed',d.dataset.story])
 stocks=rankStocks();books=rankBooks()
 const top=stocks.find(x=>x.score),dip=books.find(x=>x.dip),air=Object.values(airportFeed.regions).map(x=>x.samples.at(-1)).filter(Boolean)
 const ts=Math.max(...air.map(s=>s[0])),batch=air.filter(s=>ts-s[0]<900)
 $('briefDate').textContent=new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})
 $('quick').innerHTML=`<button id="topStock"><small>Why it stands out ↗</small><strong>${top?safe(top.name===top.t?top.t:top.name):'No fresh signal'}</strong><span>${top?safe(plain(top)[0]||top.t):'Wait for a new scan'}</span></button>
 <button id="topMarket"><small>Prediction markets ↗</small><strong>${books.filter(x=>x.dip).length} price dips</strong><span>${dip?'5–30% back to a past price, before costs':'No fresh matches'} · Both venues</span></button>
 <button id="topAir"><small>Regional flights ↗</small><strong>${batch.reduce((a,b)=>a+b[1],0)} aircraft</strong><span>${batch.length} regions · ${when(batch.length?new Date(ts*1000).toISOString():null)}</span></button>`
 $('topStock').onclick=()=>{$('dailySearch').value=top?.t||'';showStocks();$('stockFeed').scrollIntoView({block:'center'})}
 $('topAir').onclick=()=>viewPage('flights')
 $('topMarket').onclick=()=>openMarkets('Price dips')
 const buys=stocks.filter(x=>x.stock&&insiders(x.t).spent).sort((x,y)=>insiders(y.t).spent-insiders(x.t).spent).slice(0,3)
 $('sideBrief').innerHTML=`<div class="sheet"><small>SEC · 30 days to ${safe(ownership.asof)}</small><h3>Who bought shares?</h3>${buys.map(x=>`<div class="lineup"><button class="jump" data-look="${stocks.indexOf(x)}">${x.t} →</button><b>${usd0(insiders(x.t).spent)}</b></div>`).join('')||'<p>No purchases found.</p>'}<p>Reported insider purchases can include private deals.</p></div>
 <div class="sheet"><small>Reading the signals</small><p>More posts can mean bad news. Compare customer interest with trading activity and filings. Flight counts cover whole regions and cannot identify a company or a deal.</p><p>${error?'Radar update unavailable. Using saved feeds.':loading?'Checking feeds…':'Reddit · '+when(data.mentions?.at)+'<br>Stocktwits · '+when(pulse.twits?.asof)}</p></div>`
 $('sources').innerHTML=`<p>Rising ranks doubled Reddit mentions (at least 5), trending small caps on Stocktwits and 1.5× usual Wikipedia views (at least 30). Bigger jumps, thin analyst coverage and unusual trading add weight. This measures attention, not future returns. External symbols may include funds. Under the radar uses at most three analysts in a limited Dec 21, 2026 sample. Missing coverage never counts as zero.</p>
 <p>${link('https://apewisdom.io/api/','ApeWisdom')} · up to 500 symbols · ${when(data.mentions?.at)}. Fallback forum counts come from a single subreddit. Wikipedia compares a completed day with the previous 14-day median · ${when(data.wiki?.at)}. SEC filings through ${safe(db.asof)}. FINRA volume through ${Object.keys(volume).sort().at(-1)}.</p>
 <p>Price dips need 1,000 in 24h volume (contracts on Kalshi, dollars on Polymarket), a buy price of 10–90¢, a gap of at most 3%, over one hour left, and 5–30% upside if a reference price returns. Polymarket uses last trade minus reported daily change. Kalshi uses previous price. Prices can fall further. Up to 1,250 active two-sided binary markets per venue, excluding Kalshi combinations. Checks are scheduled every 20 minutes and may be delayed.</p>`
 showStocks();showBooks();shortlist()
 for(const [id,key] of expanded){
 const d=$(id).querySelector('details[data-story="'+key+'"]')
 if(d)d.open=true
 }
}
function openMarkets(mode){
 $('bookSort').value=mode;$('lookup').value='';$('outcome').selectedIndex=0
 $('venue').firstElementChild.click();viewPage('predictions')
}
async function refreshBrief(){
 if(loading)return
 loading=true;$('reloadFeed').disabled=true;$('reloadFeed').textContent='Checking…'
 try{
 const r=await fetch('https://raw.githubusercontent.com/GrantPaston123/QuietCapital/main/radar.json',{cache:'no-store',signal:AbortSignal.timeout(18000)})
 if(!r.ok)throw Error()
 const d=await r.json()
 if(!d.mentions&&!d.Kalshi&&!d.Polymarket)throw Error()
 data=d;error=false
 }catch{error=true}
 finally{loading=false;$('reloadFeed').disabled=false;$('reloadFeed').textContent='↻ Refresh';paint()}
}
$('bookSort').add(new Option('5–10% to prior price'),1)
$('saved').onclick=()=>{viewPage('today');$('stockFilters').lastElementChild.click();$('stockFilters').scrollIntoView({block:'center'})}
choices('stockFilters',filter,v=>{filter=v;limit=6;$('dailySearch').value=''})
choices('venue',venue,v=>{venue=v;count=12})
$('allStocks').onclick=()=>discover(false)
$('allBooks').onclick=()=>openMarkets('Most active')
$('dailySearch').oninput=()=>{limit=6;showStocks()}
$('moreStocks').onclick=()=>{limit+=8;showStocks()}
$('moreBooks').onclick=()=>{count+=16;showBooks()}
$('lookup').oninput=()=>{count=12;if($('lookup').value)$('bookSort').value='Most active';showBooks()}
$('bookSort').onchange=$('outcome').onchange=()=>{count=12;showBooks()}
$('reloadFeed').onclick=()=>{refreshBrief();updateSignals().then(paint);checkAir().then(paint)}
$('pmCheck').addEventListener('click',refreshBrief)
function handle(e){
 const btn=e.target.closest('button');if(!btn)return
 const {book,look,pin}=btn.dataset
 if(btn.dataset.range!=null)stockMath(stocks[btn.dataset.range])
 if(book!=null)peek(books[book])
 if(look!=null){deskMode='overview';chooseSignal(stocks[look].t);viewPage('research')}
 if(pin!=null){
 const x=stocks[pin]
 if(x.stock){x.stock.pref.star=!x.stock.pref.star;save();draw()}
 else{saved['s:'+x.t]=pinned(x)?false:x.name;persist()}
 paint()
 }
 if(btn.id==='browse'||btn.id==='resetPool')openMarkets('Most active')
}
$('today').onclick=$('wide').onclick=handle
document.querySelector('nav').addEventListener('click',paint)
setInterval(()=>{if(!document.hidden)refreshBrief()},300000)
setInterval(()=>{if(!document.hidden)paint()},60000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden){paint();refreshBrief()}})
window.addEventListener('feedsready',paint)
paint();refreshBrief()
function goToLink(){
 if(location.hash==='#top15')viewPage('pounce')
 if(location.hash==='#tape')openTape('GPRO')
}
window.addEventListener('hashchange',goToLink)
goToLink()
})()
