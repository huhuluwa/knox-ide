'use strict'
// 教室支持 JavaScript 的一小部分纯数学表达式。解析时只创建数值运算，不把草稿当脚本运行。
function readFormula(source,args){
  if(typeof source!=='string'||source.length>180||!source.trim())throw Error('请写一行不超过 180 个字符的表达式。')
  const tokens=source.match(/(?:[0-9]+[.]?[0-9]*|[.][0-9]+)(?:[eE][+-]?[0-9]+)?|[A-Za-z_$][\w$]*|\*\*|===|!==|<=|>=|&&|\|\||\S/g)
  const ops={
    '||':[1,(a,b)=>a||b],'&&':[2,(a,b)=>a&&b],
    '===':[3,(a,b)=>a===b],'!==':[3,(a,b)=>a!==b],
    '<':[4,(a,b)=>a<b],'<=':[4,(a,b)=>a<=b],'>':[4,(a,b)=>a>b],'>=':[4,(a,b)=>a>=b],
    '+':[5,(a,b)=>a+b],'-':[5,(a,b)=>a-b],
    '*':[6,(a,b)=>a*b],'/':[6,(a,b)=>a/b],'%':[6,(a,b)=>a%b],'**':[7,(a,b)=>a**b]
  }
  const arity={abs:1,sqrt:1,cos:1,sin:1,exp:1,round:1,floor:1,min:2,max:2,pow:2}
  let i=0
  function take(t){
    if(tokens[i]!==t)throw Error('这里需要 '+t+'，请检查括号或逗号。')
    i++
  }
  function atom(){
    const key=tokens[i++],index=args.indexOf(key)
    if(key===undefined)throw Error('这行还没写完，运算符后面需要一个数或变量。')
    if(key==='('){
      const sub=expr(1);take(')');return sub
    }
    if(key==='-'||key==='+'||key==='!'){
      const val=atom()
      if(tokens[i]==='**')throw Error('幂运算前的负数需要用圆括号包起来。')
      return key==='-'?a=>-val(a):key==='!'?a=>!val(a):a=>+val(a)
    }
    if(index!==-1)return a=>a[index]
    if(key==='true'||key==='false')return ()=>key==='true'
    if(key==='Math'){
      take('.')
      const name=tokens[i++]
      if(name==='PI')return ()=>Math.PI
      if(!Object.hasOwn(arity,name))throw Error('本课支持 Math.PI、sin、cos、exp、min、max、abs、sqrt、pow、floor、round。')
      take('(')
      const one=expr(1)
      if(arity[name]===2){
        take(',');const two=expr(1);take(')')
        return a=>Math[name](one(a),two(a))
      }
      take(')');return a=>Math[name](one(a))
    }
    if(/^[\d.]/.test(key)&&Number.isFinite(Number(key))&&!/^0\d/.test(key))return ()=>Number(key)
    throw Error('无法识别「'+key+'」。本课参数有 '+args.join('、')+'，只需填写箭头右侧的表达式。')
  }
  function expr(min){
    let node=atom()
    while(Object.hasOwn(ops,tokens[i])&&ops[tokens[i]][0]>=min){
      const key=tokens[i++],[rank,op]=ops[key],a=node,b=expr(rank+(key==='**'?0:1))
      node=values=>op(a(values),b(values))
    }
    return node
  }
  if(/\+\+|--/.test(source))throw Error('本课不支持自增或自减。请用空格分隔运算符。')
  const calculate=expr(1)
  if(tokens[i]===';')i++
  if(i!==tokens.length)throw Error('「'+tokens[i]+'」前缺少运算符，或有多余内容。乘法要写 *。')
  return (...numbers)=>{
    const value=calculate(numbers)
    if(typeof value!=='boolean'&&!Number.isFinite(value))throw Error('结果不是有限数，请检查除数、根号和指数。')
    return value
  }
}
if(typeof module!=='undefined')module.exports=readFormula
