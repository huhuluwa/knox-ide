'use strict'
const dns=require('node:dns').promises,net=require('node:net'),https=require('node:https')
const {Parser}=require('./vendor/html.min')
const blocked=new net.BlockList()
for(const range of ['0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16','172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.88.99.0/24','192.168.0.0/16','198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/3','2001::/23','2001:db8::/32','2002::/16','3fff::/20']){
  const [ip,bits]=range.split('/')
  blocked.addSubnet(ip,+bits,ip.includes(':')?'ipv6':'ipv4')
}
function routable(ip){
  const version=net.isIP(ip)
  return version===4?!blocked.check(ip):version===6&&/^[23][0-9a-f]{3}:/i.test(ip)&&!blocked.check(ip,'ipv6')
}
// Some desktop TUN clients return a pair of benchmarking addresses for
// every public domain. Keep TLS verification and pin that pair's IPv4.
function virtualPair(addresses){
  return addresses.length===2&&addresses.some(x=>/^198\.(18|19)\./.test(x.address))&&addresses.some(x=>/^2001:2::/.test(x.address))
}
function publicURL(value){
  let url
  try{url=new URL(value)}catch{throw Error('请填写完整的公开 HTTPS 网址。')}
  const host=url.hostname.replace(/\.$/,'')
  if(url.protocol!=='https:'||url.port||url.username||url.password||url.href.length>2400||net.isIP(host)||!host.includes('.')||
    /(^|\.)(?:localhost|local|internal|lan|home|invalid|test|onion)$/i.test(host))throw Error('请使用标准端口的公开 HTTPS 域名，不携带账号信息。')
  for(const k of url.searchParams.keys())if(/(?:token|secret|key|auth|signature|session|password|^sig$|^code$)/i.test(k))throw Error('请去掉链接中的访问凭据。')
  url.hash=''
  return url
}
function parse(html){
  const ignore=new Set(['script','style','nav','aside','textarea','footer','svg','form','iframe','noscript','template','button','canvas'])
  const blocks=/^(?:p|h[1-6]|li|br|tr|pre|section|div|hr|blockquote|table|dt|dd)$/
  const out={title:'',body:'',main:'',article:''}
  const stack=[]
  let hidden=0,pre=0,area='body'
  function write(t){
    if(hidden)return
    if(!pre)t=t.replace(/\s+/g,' ')
    for(const k of new Set(area==='title'?['title']:['body',area]))out[k]+=t
  }
  const parser=new Parser({
    onopentag(tag,attr){
      const hide=ignore.has(tag)||attr.hidden!=null||attr['aria-hidden']==='true'
      stack.push({hide,area})
      if(hide)hidden++
      if(tag==='main'||tag==='article'||tag==='title')area=tag
      if(tag==='div'&&attr.id==='content'&&attr.class==='article-intro')area='article'
      if(tag==='pre')pre++
      if(blocks.test(tag))writeBefore()
      if(tag==='img'&&attr.alt)write(' [图示 '+attr.alt.slice(0,150)+'] ')
    },
    ontext:write,
    onclosetag(tag){
      if(blocks.test(tag))writeBefore()
      if(tag==='pre')pre--
      const old=stack.pop()
      if(old){if(old.hide)hidden--;area=old.area}
    }
  })
  function writeBefore(){
    if(!hidden)for(const k of new Set(['body',area]))out[k]+='\n'
  }
  parser.end(html)
  const tidy=s=>s.replace(/[ \t]*\n\s*\n+/g,'\n').replace(/[\t ]+\n/g,'\n').trim()
  const content=[out.article,out.main].find(x=>tidy(x).length>=240)||out.body
  return {title:tidy(out.title).slice(0,180),text:tidy(content).slice(0,20000)}
}
async function read(value,abort=new AbortController().signal,index){
  const signal=AbortSignal.any([abort,AbortSignal.timeout(22000)])
  let url=publicURL(value)
  for(let count=0;count<=4;count++){
    signal.throwIfAborted()
    const addresses=await new Promise((resolve,reject)=>{
      const stop=()=>reject(signal.reason)
      signal.addEventListener('abort',stop,{once:true})
      dns.lookup(url.hostname,{all:true}).then(resolve,reject).finally(()=>signal.removeEventListener('abort',stop))
    })
    if(!addresses.length||(!virtualPair(addresses)&&addresses.some(x=>!routable(x.address))))throw Error('仅支持公开互联网网页。')
    const target=addresses.find(x=>x.family===4)||addresses[0]
    const res=await new Promise((resolve,reject)=>{
      const req=https.get(url,{signal,agent:false,lookup:(h,opts,done)=>opts.all?done(null,[target]):done(null,target.address,target.family),
        headers:{'User-Agent':'Knox/1.0 CourseReader','Accept':index?'text/html, application/json':'text/html, text/plain, text/markdown','Accept-Encoding':'identity'}},resolve)
      req.on('error',reject)
    })
    const type=res.headers['content-type']||''
    if([301,302,303,307,308].includes(res.statusCode)&&res.headers.location){
      res.destroy()
      url=publicURL(new URL(res.headers.location,url))
      continue
    }
    if(res.statusCode!==200||!(index?/^(?:text\/html|application\/json)\b/i:/^text\/(html|plain|markdown)(?:;|$)/i).test(type)){
      res.destroy()
      throw Error('无法读取正文（HTTP '+res.statusCode+'）。请粘贴可使用的文字或视频讲稿。')
    }
    const parts=[]
    let size=0
    for await(const chunk of res){
      if((size+=chunk.length)>2000000){res.destroy();throw Error('页面过大，请直接粘贴相关段落。')}
      parts.push(chunk)
    }
    const raw=Buffer.concat(parts)
    const html=new TextDecoder(/charset=["']?(gb2312|gbk|gb18030)/i.test(type+raw.subarray(0,800).toString())?'gb18030':'utf-8').decode(raw)
    if(index)return index(html,url,type)
    const result=/text\/html/i.test(type)?parse(html):{title:'',text:html.trim().slice(0,20000)}
    if(result.text.length<80||/^(just a moment|请登录|security verification)/i.test(result.title))throw Error('可用正文太少，请补充文字或视频讲稿。')
    return {url:url.href,title:result.title||url.hostname,text:result.text}
  }
  throw Error('链接跳转次数过多，请粘贴最终的公开网址。')
}
module.exports={read,parse,publicURL,routable}
