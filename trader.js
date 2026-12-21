const cashUSD=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'})
const deltaText=n=>Number.isFinite(n)?(n>0?'+':'')+(100*n).toFixed(1)+'%':'—'
const dollarsM=n=>Number.isFinite(n)?(n<0?'−':'')+'$'+Math.abs(n).toFixed(1)+'M':'—'
function median(a){
 const b=a.slice().sort((x,y)=>x-y)
 return (b[Math.floor(b.length/2)]+b[Math.floor((b.length-1)/2)])/2
}
function measures(r){
 const t=r.fin?.trend||{},pair=k=>Array.isArray(t[k])&&t[k].length===2&&t[k].every(Number.isFinite)?t[k]:null
 const sales=pair('sales'),profit=pair('income'),op=pair('op'),cfo=pair('cfo'),capex=pair('capex'),buy=pair('buybacks')
 const growth=sales&&sales[1]>0?sales[0]/sales[1]-1:null
 const margin=op&&sales?op.map((n,i)=>n/sales[i]):null
 const marginChange=margin?margin[0]-margin[1]:null
 const left=cfo&&capex?cfo.map((n,i)=>n-capex[i]):null
 const conflict=profit?.[0]>0&&cfo?.[0]<0&&t.days===t.cashDays
 const caution=r.events.some(e=>e[1]==='Risk')||r.group==='public'
 return {t,sales,profit,op,cfo,capex,buy,growth,margin,marginChange,left,conflict,caution}
}
let lens='all'
function tradingData(){
 const values=db.rows.map(r=>flow(r.ticker).ratio).filter(Number.isFinite)
 const typical=values.length>=10?median(values):null
 return db.rows.map(rate).map(r=>{
   const m=measures(r),f=flow(r.ticker)
   const relative=typical>0&&f.ratio?f.ratio/typical:null
   const days=Object.keys(volume).sort().slice(-3)
   const repeat=days.filter(d=>volume[d][r.ticker]?.[0]>f.median*1.25).length
   const owner=r.events.some(([d,k])=>k==='Ownership'&&age(d)<=90)
   const clear=m.growth>0&&m.profit?.[0]>0&&m.left?.[0]>0&&!m.caution
   const warning=m.caution||m.left?.[0]<0||m.marginChange<-.02
   return {...r,m,f,relative,typical,repeat,owner,clear,warning}
 })
}
const screens={
 all:['All companies','Choose a company to see what changed, what could go wrong and how a hypothetical trade would work.'],
 buying:['Insider buys','Priced Form 4 purchases in the 30-day filing window. Select All sizes to include micro-caps.'],
 overlap:['Growth + volume','Sales growth, positive net income, cash after capital spending and unusual off-exchange volume together. Check recent news and valuation before assuming a catalyst.'],
 clear:['Growth + cash','Sales grew, net income and cash after capital spending were positive, and no selected risk or public deal flag appeared.'],
 unusual:['Unusual volume','Latest volume was at least 1.25× its own median and at least 1.15× the typical move across tracked names.'],
 owner:['Ownership changes','A 13D or amendment appeared within 90 days. Check Item 4 for the investor’s stated plans.'],
 improve:['Margin gains','Sales rose and the business kept a larger operating profit per dollar of sales than a year earlier.'],
 warning:['Red flags','Negative cash after capital spending, operating margin down over two percentage points, a risk filing or existing deal paperwork.']
}
function matchLens(r,key){
 if(key==='buying')return insiders(r.ticker).buy.length>0
 if(key==='overlap')return r.clear&&matchLens(r,'unusual')
 return key==='all'||(key==='improve'?r.m.growth>0&&r.m.marginChange>0:key==='unusual'?r.f.ratio>=1.25&&r.relative>=1.15:r[key])
}
function showLenses(rows){
 el('lenses').innerHTML=Object.entries(screens).map(([k,[title]])=>'<button aria-pressed="'+(k===lens)+'" class="'+(k===lens?'on':'')+'" data-key="'+k+'">'+title+' <b>'+rows.filter(r=>matchLens(r,k)).length+'</b></button>').join('')
 el('exp').textContent=screens[lens][1]
 for(const button of el('lenses').children)button.onclick=()=>{lens=button.dataset.key;chosen=null;draw()}
}
function brief(r){
 const {m,f}=r,up=[],risk=[]
 if(m.growth!=null)(m.growth>0?up:risk).push('Sales '+deltaText(m.growth)+' versus last year.')
 if(m.marginChange!=null)(m.marginChange>0?up:risk).push('Operating margin '+(m.marginChange>0?'+':'')+(m.marginChange*100).toFixed(1)+' points.')
 if(m.left)(m.left[0]>0?up:risk).push(dollarsM(m.left[0])+' cash after capital spending.')
 if(m.profit?.[0]<0)risk.unshift('The company reported a net loss.')
 if(m.conflict)risk.unshift('Reported profit was positive but operations consumed cash in the same period.')
 if(r.group==='public')risk.unshift('Deal paperwork already exists. Check announced terms.')
 if(r.events.some(e=>e[1]==='Risk'))risk.unshift('A risk filing needs review. Open the 8-K below.')
 if(!risk.length)risk.push('A strong report can already be priced in. Check the current price and debt before assuming upside.')
 if(r.clear&&matchLens(r,'unusual'))up.unshift('Sales growth and positive cash after capital spending coincide with unusually high volume.')
 if(r.owner)up.push('An investor filed a 13D or amendment in the past 90 days.')
 const next=r.events.find(e=>e[1]==='Risk')||r.events.find(e=>e[1]==='Transaction')||r.events.find(e=>e[1]==='Ownership')||r.events[0]
 const url=a=>'https://www.sec.gov/Archives/edgar/data/'+r.cik+'/'+a.replaceAll('-','')+'/'+a+'-index.html'
 const note=next?.[1]==='Transaction'?'Check which side of the transaction this company is on.':next?.[1]==='Ownership'?'Read Item 4 for plans to push for a sale. An amendment alone says little.':next?.[1]==='Risk'?'Check the reason for the warning and whether it has been resolved.':'Look for a business explanation for recent trading, including earnings or financing.'
 const dates=Object.keys(volume).sort(),counts=dates.map(d=>volume[d][r.ticker]?.[0]||0)
 return `<div class="box quick"><small>Business check · ${m.t.form==='10-K'?'Full year':'Latest available period'} · ${esc(r.fin?.end||'unavailable')}</small>
 <h3>What changed</h3><p>${up.join(' ')||'No positive comparison surfaced in the available metrics.'}</p>
 <h3 class=amber>What could go wrong</h3><p>${risk.join(' ')}</p>
 <p>${next?'<a target=_blank rel=noopener href="'+url(next[4])+'">Review '+esc(next[2])+' ↗</a> · ':''}${note}</p>
 <div class=row><button id=trade>Test a trade</button><a target=_blank rel=noopener href="https://stockanalysis.com/stocks/${r.ticker.toLowerCase()}/">Check price ↗</a></div></div>
 <div class=box><small>Off-exchange volume · ${f.date||'No current data'}</small>
 <div class=hist>${counts.map((n,i)=>'<i title="'+dates[i]+' · '+fmt(Math.round(n))+'" style="height:'+Math.max(2,98*n/Math.max(1,...counts))+'%"></i>').join('')}</div>
 <div class=row><small>${dates[0]}</small><small>${dates.at(-1)}</small></div>
 <p>${r.relative?'<b class=mint>'+f.ratio.toFixed(2)+'×</b> its usual volume. The typical tracked stock saw '+r.typical.toFixed(2)+'×. That puts this stock at '+r.relative.toFixed(2)+'× the group’s relative volume. '+r.repeat+' of the last 3 sessions topped 1.25× its median.':'Not enough trading history for comparison.'}</p><p>Higher volume can mean buying or selling. It does not confirm a bid.</p></div>
 <details open><summary>Business results vs. last year</summary>
 <p>Sales and earnings · ${m.t.days||'—'} days ending ${esc(r.fin?.end||'—')} vs ${esc(m.t.prior||'—')}. Cash figures · ${m.t.cashDays||'—'} days ending ${esc(r.fin?.end||'—')} vs ${esc(m.t.cashPrior||'—')}.</p>
 <table class=results><thead><tr><th>USD</th><th>Latest</th><th>Prior</th></tr></thead><tbody>${[['Sales',m.sales],['Net income',m.profit],['Operating margin',m.margin],['Operating cash',m.cfo],['Capital spending',m.capex],['Cash left',m.left],['Share buybacks',m.buy]].map(([l,v])=>'<tr><td>'+l+'</td>'+[0,1].map(i=>'<td>'+(v?(v===m.margin?pct(v[i]):dollarsM(v[i])):'—')+'</td>').join('')+'</tr>').join('')}</tbody></table>
 <p>Cash left = operating cash flow less purchases of property and equipment. Missing values are unknown. Cash periods can be longer than earnings periods.</p>
 ${[...new Set([m.t.acc,m.t.cashAcc])].filter(a=>typeof a==='string'&&/^\d{10}-\d{2}-\d{6}$/.test(a)).map(a=>'<a target=_blank rel=noopener href="'+url(a)+'">Financial filing ↗</a>').join(' · ')}</details>`
}
function openPlan(r){
 const t=el('paper'),p=r.pref
 t.innerHTML=`<div class=row><h2>${esc(r.ticker)} · Paper trade</h2><button id=closePlan>Close</button></div>
 <p>No order is placed. Check the share prices and enter a loss budget. Confirm the quote before logging.</p>
 <div class=fields>${['Entry price $','Downside price $','Upside price $','Cash available $','Loss budget $','Total trading costs $'].map((l,i)=>'<label>'+l+'<input type=number step=any min=0 id=p'+i+' placeholder="'+[20,17,26,1000,60,0][i]+'"></label>').join('')}</div>
 <label class=thesis>What would change your mind?<input id=thesis maxlength=160 placeholder="Example — Next report shows declining sales"></label>
 <div class=output id=result role=status></div>
 <p>Assumes whole shares, no leverage and two exits. Prices can gap below your downside price. A total loss can exceed your budget.</p>
 <div class=row><button id=illustrate>Try example</button><button id=record disabled>Log paper trade</button></div><p id=notice></p>`
 const a=Array.from({length:6},(_,i)=>el('p'+i))
 a.forEach((x,i)=>x.value=p.draft?.[i]??(i===5?'0':''))
 el('thesis').value=p.reason||''
 let valid
 function update(){
   valid=null;el('record').disabled=true;el('notice').textContent=''
   p.draft=a.map(x=>x.value);p.reason=el('thesis').value;save()
   const [e,d,u,b,l,c]=p.draft.map(Number),result=el('result')
   if(a.some(x=>x.value==='')){result.textContent='Fill in all six amounts to see both outcomes.';return}
   if(!(e>0&&d>=0&&d<e&&u>e&&b>c&&l>c&&c>=0&&Math.max(...p.draft.map(Number))<=1e10)){result.textContent='Downside must be below entry, upside above entry and costs below both budgets.';return}
   const n=Math.floor(Math.min((b-c)/e,(l-c)/(e-d))+1e-10)
   if(!Number.isSafeInteger(n)||n<1){result.textContent='No whole share fits both limits.';return}
   const loss=n*(e-d)+c,gain=n*(u-e)-c
   if(gain<=0){result.textContent='Trading costs consume the entire upside.';return}
   result.innerHTML=`<small>Shares fitting both limits</small><b>${fmt(n)} shares · ${cashUSD(n*e)} invested</b><div class=row><p>Upside <b>+${cashUSD(gain)}</b></p><p>Downside <b class=amber>−${cashUSD(loss)}</b></p></div>Reward / risk ${(gain/loss).toFixed(2)}× · Break-even win rate ${pct(loss/(loss+gain))}<p>This is the win rate required at these prices, not a forecast. If the stock goes to zero, the loss is ${cashUSD(n*e+c)}.</p>`
   valid={e,d,u,c,n};el('record').disabled=false
 }
 a.forEach(x=>x.oninput=update);el('thesis').oninput=update
 el('illustrate').onclick=()=>{a.forEach(x=>x.value=x.placeholder);update();el('notice').textContent='Illustration only. Replace these numbers with your own.'}
 el('record').onclick=()=>{
   if(!valid)return
   if(r.pref.open){el('notice').textContent='An open trade already exists for this company. Review it in Paper journal.';return}
   p.open={...valid,name:r.ticker,reason:p.reason,date:new Date().toISOString().slice(0,10),scan:db.asof}
   save();t.close();journal()
 }
 el('closePlan').onclick=()=>t.close();update();t.showModal()
}
function journal(){
 const modal=el('paper')
 const trades=Object.entries(prefs).filter(([id,v])=>/^\d+$/.test(id)&&v?.open)
 const done=Object.values(prefs).flatMap(o=>o?.closed||[])
 const pnl=done.reduce((s,x)=>s+x.pnl,0)
 modal.innerHTML=`<div class=row><h2>Paper journal</h2><button id=closePlan>Close</button></div><p>Saved in this browser. Enter an observed price to simulate closing a position. Excludes dividends, splits and taxes.</p><div class=output><small>Closed simulations · ${done.length}</small><b>${cashUSD(pnl)}</b> ${done.filter(x=>x.pnl>0).length} profitable · ${trades.length} open</div><div id=openTrades></div><h3>Closed trades</h3>${done.sort((a,b)=>b.closed.localeCompare(a.closed)).map(x=>'<p>'+esc(x.name)+' · '+esc(x.closed)+' · '+cashUSD(x.pnl)+' · '+esc(x.reason)+'</p>').join('')||'<p>No closed trades yet.</p>'}`
 if(!trades.length)el('openTrades').innerHTML='<p>Choose a company and click Test a trade to start.</p>'
 for(const [id,p] of trades){
   const x=p.open,box=document.createElement('section');box.className='box'
   box.innerHTML=`<b>${esc(x.name)} · ${fmt(x.n)} shares at ${cashUSD(x.e)}</b><p>Logged ${esc(x.date)} · SEC snapshot ${esc(x.scan)}<br>Downside ${cashUSD(x.d)} · Upside ${cashUSD(x.u)} · Costs ${cashUSD(x.c)}</p><p>${esc(x.reason)}</p><label>Exit price $<input type=number step=any min=0></label><p class=mint></p><button disabled>Close simulated trade</button>`
   const input=box.querySelector('input'),button=box.querySelector('button')
   let value
   input.oninput=()=>{
     value=input.valueAsNumber
     button.disabled=!(value>=0&&value<=1e10)
     box.querySelector('.mint').textContent=button.disabled?'':'Simulated P/L '+cashUSD((value-x.e)*x.n-x.c)
   }
   button.onclick=()=>{(p.closed??=[]).push({...x,exit:value,pnl:(value-x.e)*x.n-x.c,closed:new Date().toISOString().slice(0,10)});delete p.open;save();journal()}
   el('openTrades').append(box)
 }
 el('closePlan').onclick=()=>modal.close()
 if(!modal.open)modal.showModal()
}
