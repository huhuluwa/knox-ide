'use strict'
if(Bay) (function(){
  const $=id=>document.getElementById(id)
  const set=(id,s)=>{if($(id).textContent!==String(s))$(id).textContent=s}
  const {all,check}=Chapters,save=Bay.save
  const clip=BayRace.clamp,{vec,PI}=Art
  const knobs={
    fraction:['里程',0,750,5,375,'m'],
    center:['木板编号',0,9,1,3,''],
    hover:['时间倍率',.25,2,.25,1,'×'],
    advance:['速度',5,30,1,18,'m/s'],
    follow:['换线频率',.5,2,.25,1,'×'],
    jump:['起跳速度',5,11,.5,7.5,'m/s'],
    inRing:['横向偏差',-4,4,.1,0,'m'],
    fov:['冲刺强度',0,1,.05,.75,''],
    wheel:['旋转周期',8,60,1,42,'s'],
    train:['列车速度',6,32,1,14,'m/s'],
    leap:['跃起高度',2,7,.25,4,'m'],
    fade:['尾迹年龄',0,1,.05,.5,''],
    pixelRatio:['倍率上限',.75,1.75,.05,1,'×'],
    reward:['连击数',1,20,1,9,'次']
  }
  let index=0,current,attempt,own=false,err='',knob=0,marker,refresh
  const readout=val=>typeof val==='number'?Number(val.toFixed(4)):String(val)
  const remember=()=>{save.index=index;save.drafts[current.key]=$('formula').value;Bay.store()}
  if(!save.drafts||typeof save.drafts!=='object'||Array.isArray(save.drafts))save.drafts={}
  save.done=all.filter(l=>Array.isArray(save.done)&&save.done.includes(l.key)).map(l=>l.key)
  for(const [i,l] of all.entries())$('chapters').add(new Option(l.title,String(i)))
  function progress(){
    const count=save.done.length
    set('units',count+' / '+all.length);$('done').value=count
    $('graduate').hidden=count!==all.length
    for(const [i,l] of all.entries())$('chapters').options[i].text=
      (save.done.includes(l.key)?'✓ ':'')+String(i+1).padStart(2,'0')+'　'+l.title
  }
  function changeDial(){
    const dial=knobs[current.key]
    knob=Number($('dial').value)
    set('dialValue',knob+' '+dial[5])
  }
  function showLab(to){
    stopTutor()
    index=clip(to,0,all.length-1);current=all[index]
    const {key,why,goal,starter,params,file,sample,tryIt}=current
    $('chapters').selectedIndex=index
    $('formula').value=save.drafts[key]??starter
    set('why',why);set('task',goal);set('line','const '+key+' = '+params+' =>')
    set('sourceTitle','在 '+file+' 中怎样使用');set('usage',sample);set('tryIt',tryIt)
    set('next',index===all.length-1?'试玩成品 →':'下一课 →')
    $('prev').disabled=!index
    $('lessonBody').scrollTop=0
    $('cases').open=$('where').open=$('basics').open=false
    $('helper').hidden=true
    const [label,min,max,step,value]=knobs[key]
    set('dialLabel',label)
    Object.assign($('dial'),{min,max,step,value})
    changeDial();resetResult();progress();remember()
    set('exportStatus','')
    render()
  }
  function resetResult(){
    attempt=null;own=false;err=''
    $('compare').hidden=$('cases').hidden=true
    set('feedback','');$('feedback').className=''
    choose(false)
  }
  function choose(useMine){
    own=useMine&&!!attempt
    $('mine').setAttribute('aria-pressed',String(own))
    $('original').setAttribute('aria-pressed',String(!own))
    set('lessonView',own?'我的公式':'原版演示')
    $('lessonTag').classList.toggle('active',own)
    refresh=true
  }
  function run(){
    remember()
    try{
      const tested=check(current,$('formula').value)
      attempt=tested.run;err=''
      const bad=tested.tests.filter(x=>!x.ok)
      const list=$('rows')
      list.replaceChildren()
      for(const r of tested.tests){
        const item=document.createElement('li')
        item.textContent=r.label+' → '+r.got+(r.ok?'　✓':'，目标 '+r.want)
        if(!r.ok)item.className='wrong'
        list.append(item)
      }
      $('cases').hidden=$('compare').hidden=false
      if(tested.passed&&!save.done.includes(current.key)){
        save.done.push(current.key);Bay.store();progress()
      }
      $('feedback').className=tested.passed?'ok':'wrong'
      set('feedback',tested.passed?'通过 '+tested.tests.length+' 组检查。试试拖动预览参数。':
          '通过 '+(tested.tests.length-bad.length)+' / '+tested.tests.length+'。当 '+bad[0].label+' 时，结果为 '+bad[0].got+'，目标是 '+bad[0].want+'。')
      choose(true)
    }catch(e){
      resetResult()
      set('feedback',e.message);$('feedback').className='wrong'
    }
    $('feedback').scrollIntoView({block:'nearest'})
  }
  function render(){
    let u=0,lastS=-1,lane=0
    const key=current.key
    function demo({road,scene,camera,harbor,sea,rider,path,port,isles,p,t,elapsed,dt,view,aspect,effects}){
      const limit=(min,max,...values)=>{
        let v
        try{v=(own?attempt:Rules[key])(...values)}catch(e){err='此处表达式无有效结果'}
        if(typeof v!=='number'||!Number.isFinite(v)){err='这里需要一个有限的数值';return min}
        if(v<min||v>max)err='超出预览范围，已限制显示'
        return clip(v,min,max)
      }
      err=''
      p.s=0;p.x=0;p.h=0;p.vx=0;p.speed=0
      const state={}
      rider.root.visible=true
      camera.fov=aspect<.86?67:52
      function chase(height=4.36,dist=6.8,aim=9){
        camera.position.copy(road.frame(p.s-dist).at(p.x*.73,height))
        camera.lookAt(road.frame(p.s+aim).at(.58*p.x,1.4))
      }
      function focus(x,y,z,look,yAim=0){
        camera.position.copy(look).add(vec(x,y,z))
        camera.lookAt(look.clone().add(vec(0,yAim,0)))
      }
      let label=''
      if(refresh){
        lastS=-1;u=0;lane=0;effects.reset()
        if(key==='fade')effects.fade(v=>limit(0,1,v))
        refresh=false
      }
      switch(key){
        case 'fraction':{
          const f=limit(0,1,knob,750)
          p.s=f*750
          camera.position.copy(road.frame(p.s-29).at(14,32))
          camera.lookAt(road.frame(p.s).p)
          label='曲线参数 '+readout(f)+'　·　位置 '+readout(p.s)+' m'
          break
        }
        case 'center':{
          if(!marker){marker=Art.box(scene,0,0,0,3.55,.035,.061,'!#fc3325')}
          marker.visible=true
          const x=limit(-.5,5.5,knob,.5)
          road.place(marker,5+x,0,.051)
          rider.root.visible=false
          camera.position.copy(road.frame(6.75).at(0,6.45));camera.lookAt(road.frame(7.58).p)
          label='红线距第 0 块起点 '+readout(x)+' m'
          break
        }
        case 'hover':{
          p.s=4
          state.lift=limit(.16,1.3,elapsed*knob)
          state.look=1
          focus(1.26,1.45,3.65,road.frame(p.s).p,1.2)
          label='板底高度 '+state.lift.toFixed(3)+' m'
          break
        }
        case 'advance':{
          u=limit(0,750,u,knob,dt)
          if(u>165)u=0
          p.s=u;p.speed=knob
          chase()
          label='当前位置 '+p.s.toFixed(1)+' m'
          break
        }
        case 'follow':{
          p.s=23
          p.x=3.25*Math.sin(elapsed*1.7*knob)
          const k=limit(0,1,dt)
          lane+=(p.x-lane)*k
          camera.position.copy(road.frame(16).at(lane,4.42))
          camera.lookAt(road.frame(39).at(0,1.1))
          label='横向间距 '+Math.abs(p.x-lane).toFixed(2)+' m'
          break
        }
        case 'jump':{
          const phase=elapsed%1.6
          let vy=0,y=0
          const steps=Math.floor(phase*120)
          p.load=steps<8?(8-steps)/120:0
          p.thrust=steps>=8&&steps<17?(17-steps)/120:0
          for(let i=9;i<=steps;i++){
            vy=i<=17?vy+knob/9:vy>0?limit(-55,55,vy,1/120):vy-47/120
            y=Math.max(0,y+vy/120)
            if(y===0)break
          }
          p.h=Math.min(y,4.5);p.vy=y?vy:0;p.s=27
          focus(6.74,2.24,3.9,road.frame(27).p,2.2)
          label='离地 '+p.h.toFixed(2)+' m　·　竖直速度 '+(y?vy.toFixed(1):'0.0')+' m/s'
          break
        }
        case 'inRing':{
          state.play=true;p.s=33;p.x=knob
          camera.position.copy(road.frame(23).at(0,2.28));camera.lookAt(road.frame(33).at(0,1.32))
          try{
            const result=(own?attempt:Rules.inRing)(knob,-.12,1.86)
            label=typeof result==='boolean'?(result?'命中光环　✓':'没有命中'):'需要返回 true 或 false'
          }catch{label='无法计算命中结果'}
          break
        }
        case 'fov':{
          p.s=53;chase();state.play=true
          camera.fov=limit(28,105,knob)
          label='纵向视角 '+readout(camera.fov)+'°'
          break
        }
        case 'wheel':{
          rider.root.visible=false
          const base=harbor.wheels[0].base
          state.angle=limit(-100000,100000,elapsed,knob)
          focus(16,15,47,base.position,21)
          label='轮轴转角 '+(state.angle*180/PI%360).toFixed(1)+'°'
          break
        }
        case 'train':{
          rider.root.visible=false
          const rail=harbor.trains[0].railway
          const x=limit(0,195,elapsed+63/knob,knob,156)
          state.railX=x-78
          focus(-22,22.6,69,rail.position,22)
          label='桥上位置 '+readout(+x.toFixed(1))+' / 156 m'
          break
        }
        case 'leap':{
          rider.root.visible=false
          state.leap=v=>limit(0,10,v,knob)
          const pod=sea.dolphins[3].pod.position
          focus(-6,4,18,pod,2.23)
          label='最高点 '+readout(state.leap(.5))+' m'
          break
        }
        case 'fade':{
          state.play=true;state.power=1
          p.s=78+(elapsed*26)%79;p.speed=26
          if(p.s<lastS)effects.reset()
          lastS=p.s
          camera.position.copy(road.frame(p.s-9).at(3,5.8));camera.lookAt(road.frame(p.s-1).at(0,1))
          label='亮度 '+Math.round(100*limit(0,1,knob))+'%'
          break
        }
        case 'pixelRatio':{
          p.s=5
          state.cap=limit(.75,1.75,devicePixelRatio,knob)
          chase()
          label=view.w+' × '+view.h+' px　·　'+view.calls+' 次绘制'
          break
        }
        case 'reward':{
          const points=limit(0,99999,knob)
          p.s=12.85
          state.play=true;chase()
          label='本颗星星　+'+readout(points)+' 分'
          break
        }
      }
      set('telemetry',err||label)
      return state
    }
    demo.reset=()=>{if(marker)marker.visible=false}
    Bay.demo(demo)
  }
  function detail(answer){
    if(!$('helper').hidden&&!!$('reference').textContent===answer){$('helper').hidden=true;return}
    $('helper').hidden=false
    set('hintText',answer?'游戏中实际使用的表达式。请试着自己写一遍。':current.hint)
    set('reference',answer?current.solution:'')
    $('helper').scrollIntoView({block:'nearest'})
  }
  $('dial').oninput=changeDial
  $('chapters').onchange=()=>showLab($('chapters').selectedIndex)
  $('formula').oninput=()=>{resetResult();remember()}
  $('formula').onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.isComposing){e.preventDefault();run()}}
  $('resetExpr').onclick=()=>{$('formula').value=current.starter;resetResult();remember();$('formula').focus()}
  $('hint').onclick=()=>detail(false)
  $('answer').onclick=()=>detail(true)
  $('check').onclick=run
  $('original').onclick=()=>choose(false)
  $('mine').onclick=()=>choose(true)
  $('prev').onclick=()=>showLab(index-1)
  $('next').onclick=()=>{if(index===all.length-1){stopTutor();Bay.begin()}else showLab(index+1)}
  $('leave').onclick=()=>{stopTutor();Bay.home()}
  $('study').onclick=$('learn').onclick=()=>showLab(Number.isInteger(save.index)?save.index:0)
  let asking=false
  function stopTutor(){
    if(asking)Bay.editor.postMessage({act:'cancel'})
    asking=false;$('askTutor').open=false;$('question').value=''
    set('answerTutor','');set('sendTutor','发送给本机')
  }
  if(Bay.editor){
    $('copyProject').hidden=false
    $('askTutor').hidden=false
    $('sendTutor').onclick=()=>{
      if(asking){stopTutor();return}
      asking=true;set('sendTutor','停止提问');set('answerTutor','正在请求本机讲解…')
      Bay.editor.postMessage({act:'tutor',key:current.key,code:$('formula').value,question:$('question').value.trim()||'请用一个简单例子讲解这个公式。'})
    }
    $('readGuide').onclick=e=>{e.preventDefault();Bay.editor.postMessage({act:'guide'})}
    $('copyProject').onclick=()=>{set('exportStatus','请选择保存项目的上级文件夹。');Bay.editor.postMessage({act:'export'})}
    addEventListener('message',e=>{
      if(e.data?.type==='lesson'&&all[e.data.index])showLab(e.data.index)
      if(e.data?.type==='tutor'&&asking&&e.data.key===current.key){
        set('answerTutor',e.data.answer)
        if(e.data.done){asking=false;set('sendTutor','发送给本机')}
        $('answerTutor').scrollIntoView({block:'nearest'})
      }
      if(e.data?.type==='exported'){
        set('exportStatus',e.data.message);$('exportStatus').scrollIntoView({block:'nearest'})
      }
    })
    Bay.editor.postMessage({act:'lessonReady'})
  }
})()
