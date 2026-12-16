'use strict'
// 音效全部由浏览器合成。用户点开声音前不创建音频上下文。
function makeSound(){
  let ctx,out,wind,filter
  async function enable(yes){
    if(!yes){if(ctx)await ctx.suspend();return}
    if(!ctx){
      ctx=new AudioContext()
      out=ctx.createGain();out.gain.value=.29;out.connect(ctx.destination)
      const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
      const data=noise.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
      const stream=ctx.createBufferSource()
      stream.buffer=noise;stream.loop=true
      filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=270
      wind=ctx.createGain();wind.gain.value=.03
      stream.connect(filter).connect(wind).connect(out);stream.start()
    }
    await ctx.resume()
  }
  function tone(start,end,duration,delay=0,kind='sine',gain=.23){
    if(!ctx||ctx.state!=='running')return
    const t=ctx.currentTime+delay,o=ctx.createOscillator(),level=ctx.createGain()
    o.type=kind;o.frequency.setValueAtTime(start,t);o.frequency.exponentialRampToValueAtTime(end,t+duration)
    level.gain.setValueAtTime(.0001,t);level.gain.exponentialRampToValueAtTime(gain,t+.012)
    level.gain.exponentialRampToValueAtTime(.0001,t+duration)
    o.connect(level).connect(out);o.start(t);o.stop(t+duration+.03)
  }
  function play(event,combo=0){
    if(event==='star'){
      const f=[659,784,880,988,1175,1319,1568,1760][(combo-1)%8]
      tone(f,f,.24);tone(2*f,2*f,.14,.02,'sine',.055)
    }else if(event==='ring'||event==='dash'||event==='fly'){
      tone(190,1050,.62,0,'triangle',.23)
      for(let i=0;i<4;i++)tone(440*2**(i/3),460*2**(i/3),.37,i*.052)
    }else if(event==='load')tone(154,72,.082,0,'triangle')
    else if(event==='jump'){tone(202,712,.32,0,'triangle');tone(401,1010,.28,.038,'sine',.092)}
    else if(event==='land'){tone(171,43,.32,0,'sine',combo*.52);tone(350,92,.13,.03,'triangle',.19)}
    else if(event==='clear'){tone(550,760,.16);tone(780,1190,.21,.066)}
    else if(event==='crash'){
      tone(183,32,.55,0,'sawtooth',.17);tone(117,32,.5,0,'triangle',.55)
      for(let i=1;i<=4;i++)tone(630/i,125/i,.29,i*.082,'square',.054)
    }
    else if(event==='finish')[523,659,784,1047,988,784,1047,1319].forEach((f,i)=>tone(f,f,.59,i*.12,'triangle',.3))
    else tone(event==='go'?988:554,event==='go'?1046:554,event==='go'?.54:.19)
  }
  function move(speed){
    if(!ctx||ctx.state!=='running')return
    wind.gain.setTargetAtTime(speed*.009,ctx.currentTime,.2)
    filter.frequency.setTargetAtTime(234+speed*19,ctx.currentTime,.17)
  }
  return {enable,play,move}
}
