'use strict'

// Keep code samples verbatim. A local model need not escape quotes in two languages.
const format=`【课程】课程名
【总览】从什么起点学到什么
【项目】具体作品和目标
【章节】本章名称
【知识】知识点一 | 知识点二
【原理】用数据解释原理
【图解】输入 | 发生的变化 | 结果
【步骤】第一步怎么操作
【步骤】第二步观察什么
【示例】
独立可运行的最小代码
【练习】另一个具体任务
【验收】输入和预期输出
【答案】
独立可运行的参考代码`
const keys={课程:'title',总览:'summary',项目:'project',章节:'title',知识:'knowledge',原理:'why',图解:'diagram',示例:'example',练习:'exercise',验收:'check',答案:'solution'}
function sections(text){
  const parts=text.split(/^[\t #*\d.、-]*【(课程|总览|项目|章节|知识|原理|图解|步骤|示例|练习|验收|答案|结束)】[*：: \t]*/gm)
  if(parts.length===1)return text
  const course={chapters:[]}
  let target=course
  for(let i=1;i<parts.length;i+=2){
    const tag=parts[i],value=parts[i+1].trim()
    if(tag==='结束')break
    if(tag==='章节'){
      target={steps:[]}
      course.chapters.push(target)
    }
    if(tag==='步骤'){
      target.steps?.push(...value.split(/\n(?=\s*(?:[-*]|\d+[.、)]))/).filter(Boolean))
    }else if(tag==='知识'||tag==='图解'){
      const separator=/[|｜]/.test(value)?/[|｜]/:tag==='图解'?/→|->|=>/:/[、，]/
      target[keys[tag]]=value.split(separator).map(x=>x.trim()).filter(Boolean)
    }else if(tag==='示例'||tag==='答案'){
      // A separate output transcript belongs to the explanation, not to the copied program.
      const [code,output]=value.split(/(?:\n\s*\n|(?<=\})\r?\n)(?:运行结果|运行输出|预期输出|输出结果|输出示例|编译结果|交互演示(?:（[^）\n]{1,60}）)?)[：:]\s*/,2)
      target[keys[tag]]=code.replace(/^\x60{3}[^\n]*\n([\s\S]*?)\n\x60{3}$/,'$1')
      if(tag==='示例'&&output&&target.steps?.length<8&&output.length<450)target.steps.push('示例输出为 '+output)
      if(tag==='答案'&&output&&target.check&&!target.check.includes(output)&&target.check.length+output.length<935)
        target.check+='\n参考解说明\n'+output
    }else{
      target[keys[tag]]=value
    }
  }
  // One step label sometimes contains several complete instructions. Never split code.
  for(const chapter of course.chapters){
    if(chapter.steps.length!==1)continue
    const parts=chapter.steps[0].split(/(?<=[。！？])\s*(?=\S)/u)
    if(parts.length>1&&parts.length<=8)chapter.steps=parts
  }
  return JSON.stringify(course,null,2)
}
module.exports={format,sections}
