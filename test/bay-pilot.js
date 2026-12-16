// 只根据里程与道具决定下一次按键。用 30 Hz 的离散左右键验证通关性。
function pilot(level){
  const line=level.things.filter(o=>o.type==='star'||o.type==='ring')
  const jumped=new Set()
  return p=>{
    const probe=p.s+1.53
    let j=line.findIndex(o=>o.s>=probe)
    if(j<0)j=line.length-1
    const b=line[j],a=line[Math.max(j-1,0)]
    const target=a.x+(b.x-a.x)*Math.max(0,Math.min(1,(probe-a.s)/(b.s-a.s||1)))
    const err=target-p.x-.069*p.vx
    const turn=Math.abs(err)>.126?Math.sign(err):0
    const block=level.blocks[p.obstacle]
    const jump=block&&!jumped.has(block)&&block.s-p.s<.535*p.speed&&block.s>p.s&&
      (['beam','sweep'].includes(block.type)||(block.type==='bar'&&Math.abs(block.x-target)<2))
    if(jump)jumped.add(block)
    return {turn,jump,boost:p.energy>=5&&p.boost<.76}
  }
}
if(typeof module!=='undefined')module.exports=pilot
else window.pilot=pilot
