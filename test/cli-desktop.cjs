const { _electron }=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
// Optional integration, only with a trusted CLI configured for the local test server.
const W=require('node:os').tmpdir(),P=path.resolve(__dirname,'..'),{APP}=process.env
const binary=process.argv[3]
assert.ok(binary&&path.isAbsolute(binary)&&fs.statSync(binary).isFile())
const tool=process.argv[2]
const label=({qwen:'Qwen Code',claude:'Claude Code',codex:'Codex CLI'})[tool]
assert.ok(label)
const tmp=fs.mkdtempSync(W+'/desktop-'+tool+'-'),folder=tmp+'/待办 清单',profile=tmp+'/profile'
const env={HOME:tmp,PATH:path.dirname(binary)+':'+process.env.PATH,LANG:'en_US.UTF-8',
  TMPDIR:tmp,GIT_CONFIG_COUNT:'0',CODEX_HOME:tmp+'/.codex',CLAUDE_CONFIG_DIR:tmp+'/.claude',QWEN_CODE_HOME:tmp,
  OPENAI_BASE_URL:'http://127.0.0.1:18089/v1',OPENAI_API_KEY:'local-test',OPENAI_MODEL:'qwen4-35b-a3b-abliterated',
  ANTHROPIC_BASE_URL:'http://127.0.0.1:18089',ANTHROPIC_API_KEY:'local-test',ANTHROPIC_MODEL:'qwen4-35b-a3b-abliterated',
  CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1'}
fs.mkdirSync(env.CODEX_HOME)
fs.writeFileSync(env.CODEX_HOME+'/config.toml',`model = "qwen4-35b-a3b-abliterated"
model_provider = "noxlocal"
[model_providers.noxlocal]
name = "Local Strata"
base_url = "http://127.0.0.1:18089/v1"
wire_api = "responses"
request_max_retries = 0
stream_max_retries = 0
`)
const file=folder+'/todo.js',test=folder+'/todo.test.js'
fs.cpSync(P+'/examples/待办清单',folder,{recursive:true})
const original=fs.readFileSync(file,'utf8'),tests=fs.readFileSync(test,'utf8')
fs.mkdirSync(profile+'/User',{recursive:true})
fs.writeFileSync(profile+'/User/settings.json',JSON.stringify({'window.dialogStyle':'custom','editor.accessibilitySupport':'off'}))
const wait=ms=>new Promise(r=>setTimeout(r,ms))
;(async()=>{
 const models=await (await fetch(env.OPENAI_BASE_URL+'/models',{redirect:'error',signal:AbortSignal.timeout(3000)})).json()
 assert.ok(models.data.some(m=>m.id==='qwen4-35b-a3b-abliterated'))
 const app=await _electron.launch({env,executablePath:APP+'/Contents/MacOS/Knox',args:['--user-data-dir='+profile,'--extensions-dir='+tmp+'/ext','--disable-workspace-trust','--skip-release-notes','--disable-updates',folder]})
 const w=await app.firstWindow()
 try {
  const f=w.frameLocator('iframe.webview').first().frameLocator('iframe#active-frame')
  w.setDefaultTimeout(14000)
  const click=act=>f.locator('[data-act='+act+']').first().click()
  const modal=button=>w.getByText(button,{exact:true}).last().click()
  await f.locator('#draft').waitFor()
  await click('connect')
  await f.locator('[data-route=cli]').click()
  await f.locator('#cliModel').fill('qwen4-35b-a3b-abliterated')
  const article=f.locator('#detected article').filter({hasText:label})
  const pathCode=article.getByText(binary,{exact:true})
  await pathCode.waitFor()
  await pathCode.locator('xpath=following-sibling::div[1]').getByText('检测并选择',{exact:true}).click()
  await modal('检测')
  if(tool==='codex')await click('saveCodex')
  await f.locator('#settings').waitFor({state:'hidden'})
  console.log('Mac 安装版 · 从发现列表选择',await f.locator('#sourceName').innerText())
  await click('dismiss')
  if(tool==='qwen'){
    await click('pickModel')
    const advertised=f.locator('#options button[data-value*="qwen4"][aria-pressed=false]').first()
    await advertised.waitFor({timeout:25000})
    await advertised.click()
    await f.locator('#settings').waitFor({state:'hidden'})
    await click('dismiss')
    console.log('按 ACP 返回的选项切换模型')
  }
  if(tool==='claude'){
    await click('pickEffort')
    const levels=await f.locator('#options button').evaluateAll(xs=>xs.map(x=>x.dataset.value))
    console.log('当前 CLI 允许设置',levels.join(' '))
    assert.ok(levels.includes('low'))
    await f.locator('#options button[data-value=low]').click()
    await f.locator('#settings').waitFor({state:'hidden'})
    await click('dismiss')
    assert.equal(await f.locator('#intensity').innerText(),'Low')
  }
  await f.locator('#draft').fill(tool==='codex'?"只运行两个命令修复已有项目已完成数量多算一项的问题。第一条命令是 sed -i '' 's/ + 1//' todo.js ，第二条是 node --test 。两条命令分开运行，不能合并，遇到拒绝就停止。":'请使用精确替换编辑工具，不整文件重写。修复 todo.js 已完成数量多算一项的问题。只删除导致错误的 + 1，保留原有中文标签。直接修改文件，不修改测试。运行 node --test 验证，用一句中文总结。')
  await click('send');await modal('发送任务')
  await f.locator('#stop').waitFor()
  let approvals=0,repeat=''
  for(let i=0;i<550;i++){
    await wait(220)
    if(!await f.locator('#stop').isVisible())break
    if(!await f.locator('#approval').isVisible())continue
    const msg=await f.locator('#impact').textContent()
    if(msg===repeat)continue
    repeat=msg
    const line=msg.slice(msg.indexOf('\n')+1)
    let allow=tool==='codex'&&["sed -i '' 's/ + 1//' todo.js","node --test"].some(x=>[x,"/bin/zsh -lc '"+x+"'","/bin/zsh -lc "+JSON.stringify(x)].includes(line))
    try{
      const raw=JSON.parse(msg.slice(msg.indexOf('\n')+1)),a=raw.input||raw
      if(a.file_path&&path.basename(a.file_path)==='todo.js'&&a.old_string?.includes(' + 1')&&a.old_string.replace(' + 1','')===a.new_string&&original.includes(a.old_string))allow=true
      if(['node --test','node --test todo.test.js'].includes(a.command))allow=true
    }catch{}
    await click(allow?'approve':'deny')
    console.log(allow?'批准一次':'拒绝',msg.includes('node --test')?'运行测试':'修改文件')
    approvals++
  }
  console.log('结果',await f.locator('#meta').innerText())
  console.log((await f.locator('#events').innerText()).split('\n').filter(s=>/ACP|Codex 已建立会话|进程退出|已应用|执行结束|已启动|错误|失败|已拒绝/.test(s)).join('\n'))
  assert.ok(approvals>=2)
  const receipt=await f.locator('#receipt').textContent()
  if(tool==='claude')assert.match(receipt,/--effort = low/)
  if(tool==='qwen')assert.equal(await f.locator('#receipt').getAttribute('data-status'),'match')
  console.log('会话回读',receipt.replaceAll('\n',' '))
  assert.equal(fs.readFileSync(file,'utf8'),original.replace(' + 1',''))
  assert.equal(fs.readFileSync(test,'utf8'),tests)
  require('node:child_process').execFileSync('node',['--test'],{cwd:folder})
  console.log('PASS · 独立 node --test 通过，中文标签保留，测试未改动')
  await f.locator('[data-tab=changes]').click()
  await click('undo');await modal('撤销本轮')
  await wait(700)
  assert.equal(fs.readFileSync(file,'utf8'),original)
  console.log('PASS · 桌面撤销后原文件逐字相同')
  await f.locator('#draft').fill('用中文逐个解释番茄工作法的步骤，写五百字。不要调用任何工具。')
  await click('send');await modal('发送任务')
  await f.locator('#stop').waitFor()
  await f.locator('#events').getByText(/ACP 已建立会话|Claude Code 已启动|Codex 已建立会话/).first().waitFor({state:'attached'})
  await click('stop')
  await f.locator('#stop').waitFor({state:'hidden'})
  assert.match(await f.locator('#meta').innerText(),/已停止/)
  assert.match(await f.locator('#events').textContent(),/进程退出/)
  console.log('PASS · 新任务收到真实会话，停止后进程退出')
 }catch(e){
   console.error(e.message.slice(0,500))

   process.exitCode=1
 }finally{await app.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}))
