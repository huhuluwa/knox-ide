'use strict'
const Visual=(()=>{
const esc=value=>String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const num=i=>String(i+1).padStart(2,'0')
const palette={c:['#193772','#8dc3ff'],python:['#11474e','#73e5ca'],rust:['#532b5b','#ffc185'],js:['#12463c','#adf1b5'],html:['#243a74','#ffdfad'],speed:['#462853','#eab5fc'],bay:['#075679','#79ecfb'],strek:['#192a51','#8edbff']}
const colors=c=>palette[c.id]||['#283981','#a6e0ff']
function strekImage(c,i){
  if(typeof module==='undefined')return Data.strek[i].image
  return 'data:image/png;base64,'+require('node:fs').readFileSync(require('node:path').join(__dirname,'strek/art',c.artwork[i]+'.png')).toString('base64')
}
function art(c,id='poster',wide=false){
  const [base,ink]=colors(c)
  const k=c.id.startsWith('user-')?(/JavaScript/i.test(c.track)?'js':/Three/i.test(c.track)?'bay':/HTML/i.test(c.track)?'html':/Rust/i.test(c.track)?'rust':/Python/i.test(c.track)?'python':c.id):c.id,items=[]
  const dot=(x,y,r=2,a=1,color=ink)=>items.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" opacity="${a.toFixed(2)}" fill="${color}"/>`)
  const line=(s,width=1,alpha=.7,stroke=ink)=>items.push(`<path d="${s}" fill="none" stroke="${stroke}" stroke-width="${width}" opacity="${alpha}" stroke-linejoin="round" stroke-linecap="round"/>`)
  if(k==='js'){
    for(let j=0;j<9;j++)line('M'+(20+45*j)+' 22v153',.8,.19)
    for(let j=0;j<5;j++)line('M16 '+(26+35*j)+'h370',.8,.19)
    const ys=[128,114,121,102,110,89,113,134,128,111,116,98,96,72,87,74,62,78,83,71,58,40,63,48,41]
    line(ys.map((v,i)=>(i?'L':'M')+(20+15*i)+' '+v).join(' '),3)
    dot(380,41,14,.2);dot(380,41,6)
    ys.forEach((v,i)=>line('M'+(20+15*i)+' 173v-'+(6+(i*5)%21),6,.27))
  }else if(k==='html'){
    for(let i=0;i<105;i++)dot(23+(i*97)%353,12+(i*173)%166,1+i%3*.35,.16+(i%4)*.14)
    line('M96 49L290 30 223 133Z',1,.48)
    for(const [x,y] of [[96,49],[290,30],[223,133]]){
      dot(x,y,15,.1);dot(x,y,6,.7);dot(x,y,3,1,'#fff')
      line('M'+(x-11)+' '+y+'h22M'+x+' '+(y-11)+'v22',1)
    }
    line('M0 152L56 160 110 154 160 172 291 167 340 148 400 144',1,.5)
    line('M12 181Q168 158 266 175T400 160',2,.3)
  }else if(k==='strek'){
    for(let x=0;x<=400;x+=20)line('M'+x+' 0v198',.7,.16)
    for(let y=0;y<=200;y+=20)line('M0 '+y+'h400',.7,.16)
    for(let i=0;i<3;i++){
      const size=72+24*i,x=[23,119,242][i],y=(198-size)/2
      items.push(`<image href="${strekImage(c,i)}" x="${x}" y="${y}" width="${size}" height="${size}"/>`)
      line(`M${x} ${y}h${size}v${size}h-${size}Z`,1,i===2?1:.5)
      if(i===2)for(const u of [x,x+size])for(const v of [y,y+size])dot(u,v,3.2,1,'#96f5e4')
    }
  }else if(k==='speed'){
    for(let j=0;j<8;j++){
      const end=110+250*Math.sin(.25+j*.32)
      line('M36 '+(28+20*j)+'H'+end.toFixed(1),6,.18+j*.08)
      dot(end,28+20*j,4,.95);dot(end+17,28+20*j,1.3,.9)
    }
    line('M101 20V180',1,.45)
  }else if(k==='bay'){
    dot(262,67,43,.94,'#ffe2a8')
    items.push('<path fill="#137696" d="M0 79L47 48L91 85L119 75L149 103L330 95L365 71L400 88V200H0Z"/>')
    for(let t=0;t<16;t++)line('M0 '+(111+t*6)+'q70 -6 126 -2t130 1t144 -2',1,.42)
    line('M70 204C98 134 304 156 214 110L199 104',24,.95,'#203d57')
    line('M70 204C98 134 304 156 214 110L199 104',16,1,'#f0c695')
    for(let j=0;j<18;j++)dot(110+j*7,155-24*Math.sin(j*.13),2,.93,'#fffce2')
    items.push('<path fill="#fff7e3" d="M318 109L353 109L344 45L327 45Z"/><path fill="#ed775d" d="M323 74H348L350 90H321ZM322 47L335 31L349 47Z"/>')
  }else if(k==='rust'){
    for(let i=0;i<440;i++){
      const t=i*Math.PI/220,r=54+22*Math.cos(3*t),x=r*Math.cos(2*t),y=r*Math.sin(2*t)
      dot(202+1.66*x,97+y*.98+13*Math.sin(t*3),1.1+.84*(1+Math.sin(t*3)),.5+.48*Math.sin(t*3+.3))
    }
  }else if(k==='python'){
    for(let i=0;i<28;i++)for(let j=0;j<15;j++){
      const r=Math.hypot(i-14,j-7)
      dot(54+i*10+(j-7)*7,60+(j-7)*6+2.6*i+19*Math.cos(r*.78),1.35+.06*j,.38+.035*j)
    }
  }else{
    for(let i=0;i<340;i++){
      const y=1-2*i/339,r=Math.sqrt(1-y*y),a=2.399963*i
      const z=r*Math.sin(a)
      dot(202+r*Math.cos(a)*88,99+y*86,1.8+.85*z,.57+.39*z)
    }
    items.push(`<ellipse cx="202" cy="100" rx="166" ry="34" fill="none" stroke="${ink}" opacity=".5" transform="rotate(-18 202 100)"/>`)
  }
  return `<svg class="art" role="img" aria-label="${esc(c.track)} 课程插图" viewBox="0 0 400 198" preserveAspectRatio="xMidYMid ${wide?'slice':'meet'}" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="g${id}" cx=".67" cy=".18" r=".9"><stop stop-color="${base}"/><stop offset="1" stop-color="#101831"/></radialGradient></defs><rect width="400" height="198" fill="url(#g${id})"/>${items.join('')}</svg>`
}
function diagram(c,x,i){
  const icons=[
    '<path d="M3 8h18v12H3zM7 8V4h10v4M8 14h8"/>',
    '<path d="M3 7h18M3 17h18"/><circle cx="8" cy="7" r="3" fill="white"/><circle cx="16" cy="17" r="3" fill="white"/>',
    '<path d="M4 12l5 5L20 6"/>'
  ]
  return `<figure class="flow" aria-label="第 ${i+1} 章图解">${x.diagram.map((s,j)=>`<div><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${icons[j]}</svg><span>${esc(s)}</span></div>`).join('<i aria-hidden="true">→</i>')}</figure>`
}
const chips=x=>x.knowledge.map(k=>'<span>'+esc(k)+'</span>').join('')
const steps=x=>'<ol>'+x.steps.map(item=>'<li>'+esc(item)+'</li>').join('')+'</ol>'
const code=(s,kind='')=>'<pre class="'+kind+'"><code>'+esc(s)+'</code></pre>'
function sources(c){
  return c.sources?.length?'<div class="refs"><h3>参考资料</h3>'+c.sources.map(s=>'<a rel="noopener noreferrer" target="_blank" href="'+esc(s)+'">'+esc(s)+'</a>').join('')+'</div>':''
}
return {esc,num,art,diagram,chips,steps,code,sources,strekImage}
})()
if(typeof module!=='undefined')module.exports=Visual
