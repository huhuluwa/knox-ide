'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const race=require('../extension/learn/bay/race')
const read=require('../extension/learn/bay/formula')
const rules=require('../extension/learn/bay/rules')
const {check,all}=require('../extension/learn/bay/chapters')
const tick=1/120
test('选修的 14 个任务与游戏共用规则，65 个检查区分初稿与参考解',()=>{
  assert.deepEqual(all.map(c=>c.key),Object.keys(rules))
  assert.equal(all.length,14)
  assert.equal(all.reduce((n,c)=>n+c.cases.length,0),65)
  for(const c of all){
    assert.equal(check(c,c.starter).passed,false,c.key)
    assert.equal(check(c,c.solution).passed,true,c.key)
  }
  assert.equal(check(all[0],'s * (1 / length);').passed,true)
  assert.equal(check(all[6],'x ** 2 + y ** 2 < radius ** 2').passed,true)
  assert.equal(check(all[0],'s / 750').passed,false)
})
test('公式支持运算顺序、科学计数和布尔表达式，只接受纯数学子集',()=>{
  assert.equal(read('2 ** 3 ** 2',[])(),512)
  assert.equal(read('Math.min(2.5e1, Math.pow(-3, 2) + .5)',[])(),9.5)
  assert.equal(read('!a || (t >= 2 && t !== 4)',['a','t'])(true,3),true)
  for(const s of ['','s /','Math','Math.random()','Math.sin(1,2)','-2 ** 2','s--','42; 1','s=s+1','document.title','({})','alert(2)','a'.repeat(181),'1/0','Math.sqrt(-1)']){
    assert.throws(()=>read(s,['s'])(0),Error,s)
  }
})
const routes=require('../extension/learn/bay/route')
const {course}=require('../extension/learn/lessons')
const pilot=require('./bay-pilot')
const rust=course('rust')
const sample=rust.at(-1).tests[0].expected
test('短跳与高跳蓄力，升慢落快，按住不连跳，触地前的输入可缓冲',()=>{
  function measure(hold,again){
    const p=race.fresh()
    let peak=0,top=0,land=0,loads=0,impact
    for(let i=1;i<=180;i++){
      race.step(p,{jump:i===1||i===again,hold},tick,e=>{
        if(e==='load')loads++
        if(e==='land'&&!land){land=i;impact=p.impact}
      })
      if(i<=8)assert.equal(p.h,0)
      if(i>=9&&i<=17)assert.ok(Math.abs(p.vy-8.55*(i-8)/9)<1e-6)
      if(p.h>peak&&!land){peak=p.h;top=i}
    }
    return {peak,up:top/120,down:(land-top)/120,impact,loads}
  }
  const a=measure(false),b=measure(true)
  console.log('轻按',a,'长按',b)
  assert.ok(a.peak>2&&b.peak>a.peak+.45&&b.impact>a.impact)
  for(const r of [a,b]){
    assert.equal(r.loads,1)
    assert.ok(r.up>.5&&r.down>.24&&r.down<r.up*.67)
  }
  assert.equal(measure(false,55).loads,1)
  assert.equal(measure(false,95).loads,2)
})
test('Rust 跳跃实验的 121 个采样与实际赛道每一步的毫米高度一致',()=>{
  const lesson=rust.find(l=>l.id==='jumpLab')
  const control=lesson.compare.split('\n').map(Number)
  assert.equal(control[106],1209)
  assert.equal(Math.max(...control),2266)
  for(const {n,expected} of lesson.tests){
    const p=race.fresh({...routes.courses[0],launch:n})
    const rows=[0]
    for(let i=0;i<120;i++){
      race.step(p,{jump:i===0},tick);rows.push(Math.round(1000*p.h))
    }
    assert.equal(rows.join('\n'),expected)
    if(n===9){
      assert.equal(rows[106],0)
      assert.equal(Math.max(...rows),Math.max(...control))
      assert.deepEqual(rows.slice(0,69),control.slice(0,69))
    }
  }
})
test('四种障碍撞上都立即失败，冲刺无保护，停止里程、计时和得分',()=>{
  for(const type of Object.keys(routes.types)){
    const level=routes.courses[0],block={type,s:66,x:0,...routes.types[type]}
    const p=race.fresh({...level,blocks:[block]})
    let charges=0
    for(let i=0;i<120*6&&!p.crash;i++){
      if(type==='sweep')block.x=-1.94*(p.time+tick)
      race.step(p,{boost:p.s>51&&p.energy>=5},tick,e=>{if(e==='dash')charges++})
    }
    assert.equal(p.crash?.type,type)
    assert.equal(charges,1)
    assert.ok(p.crash.speed>level.speed+5)
    assert.ok(p.s>=65.15&&p.s<66&&!p.done)
    const frozen=structuredClone(p)
    for(let i=0;i<120;i++)race.step(p,{turn:-1,jump:true,boost:true},tick)
    assert.deepEqual(p,frozen)
  }
})
test('空中撞货箱仍然失败，跳过矮栏会加分，提前起跳衔接跳台不被压回栈道',()=>{
  for(const type of ['wall','bar']){
    const p=race.fresh({...routes.courses[0],blocks:[{type,s:66,x:0,...routes.types[type]}]})
    let jumped=false,clears=0,flew=false
    for(let i=0;i<120*18&&!p.crash&&p.s<212;i++){
      const jump=!jumped&&p.s>55||p.s>174&&p.s<176&&!p.h
      jumped||=jump
      const h=p.h
      race.step(p,{jump,hold:true},tick,t=>{
        if(t==='clear')clears++
        if(t==='fly'){assert.ok(h>1&&p.h>=h-.1);flew=true}
      })
    }
    if(type==='wall')assert.ok(p.crash?.height>1.9)
    else assert.ok(flew&&clears===1&&!p.crash)
  }
})
test('按「现在跳」提示跳跃，冲刺结束后的减速段和匀速段都可以越过',()=>{
  for(const speedup of [true,false])for(const delay of [0,12,24,30]){
    const p=race.fresh()
    let pending=-1,last
    for(let i=0;i<120*25&&!p.crash&&!p.done;i++){
      const o=p.level.blocks[p.obstacle]
      if(o&&last!==o&&o.s-p.s<=race.travel(p,.606)){last=o;pending=i+delay}
      race.step(p,{jump:i===pending,boost:speedup&&p.energy>=5&&p.boost<.15},tick)
    }
    assert.ok(p.done,'延时 '+delay+' 步，冲刺 '+speedup+'，碰撞 '+p.crash?.at)
  }
})
test('六关和 Rust 原始航线均可用离散按键收齐所有星星与光环，没有掉进断桥',()=>{
  const levels=[...routes.courses,routes.workshop(sample)]
  assert.deepEqual(levels.map(l=>l.length),[260,340,440,520,610,750,320])
  assert.equal(levels.filter(l=>l.direction<0).length,2)
  for(const l of levels){
    const p=race.fresh(l),drive=pilot(l)
    let fly=0
    for(let i=0;i<120*70&&!p.done&&!p.crash;i+=4){
      const input=drive(p)
      for(let j=0;j<4&&!p.done&&!p.crash;j++){
        const prev=p.s
        race.step(p,input,tick,e=>{if(e==='fly')fly++})
        input.jump=input.boost=false
        assert.ok(p.s>prev&&p.s<=l.length&&p.h>=0&&Math.abs(p.x)<=race.edge&&p.energy<=5)
        if(l.gaps.some(([a,b])=>p.s>=a&&p.s<b))assert.ok(p.h>0&&p.trick)
      }
    }
    assert.equal(p.s,l.length,l.name+' 碰撞 '+p.crash?.at)
    assert.equal(p.medal,'金翼')
    assert.equal(fly,l.gaps.length)
    assert.equal(p.longest,l.total)
    assert.equal(p.rings,l.things.filter(o=>o.type==='ring').length)
    const finished=structuredClone(p)
    race.step(p,{jump:true,boost:true},tick)
    assert.deepEqual(p,finished)
    console.log(l.name,l.length+' m',p.stars+' 星',p.rings+' 环',p.time.toFixed(2)+' 秒',p.medal)
  }
})
test('自制关卡校验赛道边界、断桥间距、障碍、奖分和数值，损坏的成绩不进入选关',()=>{
  const valid=routes.workshop(sample.replace('320 18 3','750 21 4'))
  assert.equal(valid.length,750)
  assert.equal(valid.tone,3)
  assert.equal(valid.launch,9)
  assert.equal(valid.rewards.at(-1),200)
  for(const text of ['',null,'x'.repeat(1801),sample+'\nalert(1)',sample.replace('320','411'),sample.replace('18 3','NaN 3'),
    sample.replace(' 47',' 38.1x'),sample.replace('9 47','7 47'),sample.replace('110','480'),sample.replace('66 0','38 0'),
    sample.replace('126 0','96 0'),sample.replace('126 0','126 1'),sample.replace('232 -1','209 -1'),
    sample.replace('278 1','278 7'),sample.replace('sweep','constructor'),sample.split('\n').slice(0,5).join('\n')])
    assert.throws(()=>routes.workshop(text))
  const ok={stars:16,seconds:18,score:1999,medal:'铜翼'}
  assert.deepEqual(routes.scores({1:ok,2:{...ok,score:NaN},3:{...ok,seconds:-1},8:ok}),{1:ok})
})
