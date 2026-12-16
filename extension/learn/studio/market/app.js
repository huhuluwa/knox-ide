'use strict'
const $=id=>document.getElementById(id)
const quotes=[
  {code:'WAVE',name:'白浪科技',price:4250},
  {code:'LEAF',name:'青枝设计',price:1820},
  {code:'NOVA',name:'星港航线',price:8630},
  {code:'BAY',name:'海湾工坊',price:2890}
]
const codes=quotes.map(q=>q.code),initial=10000000
const key='noxlyre.tides.1',size=$('size')
const cashFmt=n=>'¥ '+(n/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})
const txt=(id,s)=>$(id).textContent=s
const fmt=m=>'D'+(Math.floor(m/1440)+1)+' '+[Math.floor(m/60)%24,m%60].map(n=>String(n).padStart(2,'0')).join(':')
const pct=n=>(n>0?'+':'')+n.toFixed(2)+'%'
const color=n=>n>=0?'up':'down'
const priceOf=code=>book.history[code].at(-1)
const movement=q=>Market.change(priceOf(q.code),q.price)
const record=fn=>Object.fromEntries(quotes.map(q=>[q.code,fn(q)]))
let selected=quotes[0],side='buy',windowSize=240,timer,page=0,book
function advance(state){
  state.time++
  for(const code of codes){
    const series=state.history[code]
    const move=Market.tick(state.seed)
    state.seed=move.seed
    series.push(Market.nextPrice(series.at(-1),move.move))
    if(series.length>240)series.shift()
  }
}
function fresh(){
  const state={time:570,history:record(q=>[q.price]),positions:record(()=>0),cash:initial,rows:[],seed:930}
  for(let i=0;i<120;i++)advance(state)
  return state
}
function load(){
  try{
    const s=JSON.parse(localStorage.getItem(key))
    const ok=n=>Number.isSafeInteger(n)&&n>=0
    if(s&&[s.seed,s.time,s.cash].every(ok)&&codes.every(k=>ok(s.positions[k])&&Array.isArray(s.history[k])&&s.history[k].length>0&&s.history[k].length<=240&&s.history[k].every(Market.valid))&&
      s.rows.every(r=>codes.includes(r.code)&&['买入','卖出'].includes(r.side)&&/^D\d+ \d\d:\d\d$/.test(r.time)&&[r.price,r.size,r.cash].every(ok)))return s
  }catch{}
  return fresh()
}
function save(){
  try{localStorage.setItem(key,JSON.stringify(book))}catch{txt('storage','浏览器未允许保存，关闭前请导出流水。')}
}
function pathOf(data,w,h){
  const {low,high}=Market.bounds(data)
  return data.map((price,i)=>[i*w/(data.length-1),Market.height(price,low,high)*h])
}
function draw(){
  const data=book.history[selected.code].slice(-windowSize)
  const {low,high}=Market.bounds(data),colorLine=movement(selected)>=0?'#67ebbb':'#ffa184'
  const points=pathOf(data,563,246).map(([x,y])=>[x+4,y+18])
  const path='M'+points.map(([x,y])=>x.toFixed(1)+' '+y.toFixed(1)).join(' L')
  const chart=$('chart')
  chart.innerHTML=`<defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="${colorLine}" stop-opacity=".28"/><stop offset="1" stop-color="${colorLine}" stop-opacity="0"/></linearGradient></defs>`+
    [0,1,2,3,4].map(i=>`<path d="M4 ${18+i*61.5}h565" stroke="#294043" stroke-dasharray="3 5"/><text x="647" text-anchor="end" y="${23+i*61.5}">${Market.yuan(high-(high-low)*i/4)}</text>`).join('')+
    [0,1,2,3,4].map(i=>`<text x="${4+i*140}" y="303" text-anchor="${i===0?'start':i===4?'end':'middle'}">${fmt(book.time-Math.round((data.length-1)*(1-i/4))).slice(-5)}</text>`).join('')+
    `<path d="${path}L567 270H4Z" fill="url(#fill)"/><path d="${path}" stroke="${colorLine}" fill="none" stroke-linejoin="round" stroke-width="2.5"/><g id="marker"></g>`
  txt('extent','区间最低 '+Market.yuan(low)+'　最高 '+Market.yuan(high))
  const mark=i=>{
    const [x,y]=points[i]
    $('marker').innerHTML=`<path d="M${x} 15V270" stroke="${colorLine}" stroke-dasharray="3 4"/><circle cx="${x}" cy="${y}" fill="#102826" stroke="${colorLine}" stroke-width="3" r="5"/>`
    txt('point',fmt(book.time-data.length+1+i)+'　'+cashFmt(data[i]))
  }
  chart.onpointermove=event=>{
    const pt=new DOMPoint(event.clientX,event.clientY).matrixTransform(chart.getScreenCTM().inverse())
    mark(Math.round(Math.min(1,Math.max(0,(pt.x-4)/563))*(points.length-1)))
  }
  chart.onpointerleave=()=>mark(data.length-1)
  mark(data.length-1)
}
function quote(){
  const qty=Number(size.value)
  txt('held',book.positions[selected.code]+' 股')
  txt('cost',Market.valid(qty)?cashFmt(qty*priceOf(selected.code)):'—')
}
function ledger(){
  txt('count',book.rows.length+' 笔')
  const pages=Math.max(1,Math.ceil(book.rows.length/6))
  page=Math.min(page,pages-1)
  const entries=book.rows.slice().reverse().slice(page*6,page*6+6)
  $('rows').innerHTML=entries.map(r=>`<tr><td>${r.time}</td><td>${r.code}</td><td class="${r.side==='买入'?'up':'down'}">${r.side}</td><td>${Market.yuan(r.price)}</td><td>${r.size}</td><td>${cashFmt(r.price*r.size)}</td><td>${cashFmt(r.cash)}</td></tr>`).join('')||'<tr><td colspan="7">还没有成交。试着买入 10 股，再推进模拟时间。</td></tr>'
  $('prev').disabled=page===0;$('next').disabled=page===pages-1
  $('download').disabled=!book.rows.length
  txt('page',(page+1)+' / '+pages+' 页')
}
function display(){
  const total=Market.total(book.cash,book.positions,record(q=>priceOf(q.code)))
  txt('now',fmt(book.time))
  $('metrics').innerHTML=[['账户总值',cashFmt(total)],['可用现金',cashFmt(book.cash)],['持仓市值',cashFmt(total-book.cash)],['累计盈亏',(total-initial>=0?'+':'')+cashFmt(total-initial),color(total-initial)]].map(([k,v,c])=>`<div><small>${k}</small><strong class="${c||''}">${v}</strong></div>`).join('')
  for(const q of quotes){
    const b=$('item'+q.code)
    b.classList.toggle('active',q===selected)
    const points=pathOf(book.history[q.code].slice(-32),72,23)
    b.innerHTML=`<div>${q.name}<small>${q.code} · ${book.positions[q.code]} 股</small></div><svg viewBox="-1 -3 74 29"><path fill="none" stroke="currentColor" stroke-width="2" d="M${points.join('L')}" class="${color(movement(q))}"/></svg><div>${Market.yuan(priceOf(q.code))}<small class="${color(movement(q))}">${pct(movement(q))}</small></div>`
  }
  txt('ticker',selected.code+' / 模拟分时')
  txt('name',selected.name)
  txt('price',Market.yuan(priceOf(selected.code)))
  txt('pct',pct(movement(selected)))
  $('pct').className=color(movement(selected))
  draw();quote()
}
function step(){advance(book);save();display()}
function play(on){
  clearInterval(timer)
  timer=on?setInterval(step,+$('speed').value):undefined
  txt('play',on?'暂停模拟':'开始模拟')
}
function choose(mode){
  side=mode
  for(const id of ['buy','sell'])$(id).classList.toggle('active',id===mode)
  txt('submit',side==='buy'?'模拟买入':'模拟卖出');txt('notice','')
}
function submit(event){
  event.preventDefault()
  const code=selected.code,qty=Number(size.value),price=priceOf(code)
  const result=Market[side](book.cash,book.positions[code],qty,price)
  if(!result){txt('notice',!Market.valid(qty)?'请输入正整数股数。':side==='buy'?'现金不足，请减少数量。':'持股不足，无法卖出。');return}
  const action=side==='buy'?'买入':'卖出'
  book.cash=result.cash
  book.positions[code]=result.held
  book.rows.push({time:fmt(book.time),code,side:action,price,size:qty,cash:result.cash})
  page=0;save();display();ledger()
  txt('notice','已'+action+' '+code+' '+qty+' 股，每股 '+Market.yuan(price)+' 元。')
}
for(const q of quotes){
  const b=document.createElement('button')
  b.id='item'+q.code
  b.onclick=()=>{selected=q;txt('notice','');display()}
  $('watch').append(b)
}
for(const b of document.querySelectorAll('[data-n]'))b.onclick=()=>{
  windowSize=+b.dataset.n
  for(const item of b.parentElement.children)item.classList.toggle('active',item===b)
  draw()
}
for(const b of document.querySelectorAll('[data-f]'))b.onclick=()=>{
  const max=side==='buy'?Math.floor(book.cash/priceOf(selected.code)):book.positions[selected.code]
  size.value=Math.floor(max*Number(b.dataset.f));quote()
}
$('order').onsubmit=submit
$('buy').onclick=()=>choose('buy');$('sell').onclick=()=>choose('sell')
$('prev').onclick=()=>{page--;ledger()};$('next').onclick=()=>{page++;ledger()}
$('speed').onchange=()=>{if(timer)play(true)}
$('step').onclick=step
$('play').onclick=()=>play(!timer)
size.oninput=quote
$('reset').onclick=()=>{
  if(!confirm('清空模拟持仓与流水，重放初始行情？'))return
  play(false);book=fresh();size.value=10;choose('buy');selected=quotes[0];page=0;save();display();ledger()
}
$('download').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\ufeff',Market.csv(book.rows)],{type:'text/csv;charset=utf-8'}))
  a.download='潮汐盘-模拟成交.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
book=load();display();ledger()
