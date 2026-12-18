
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'

const chromePath = process.env.VOCALOG_CHROME
if (!chromePath) throw Error('Set VOCALOG_CHROME to the Chrome executable path.')
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const temporary = await mkdtemp(join(tmpdir(),'vocalog-test-'))
const types = {'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'}
const missing = []
const server = http.createServer(async (req,res)=>{
  const path = new URL(req.url,'http://local').pathname
  if (path==='/favicon.ico') return res.writeHead(204).end()
  const file = resolve(root,'.'+path)
  try {
    if (!file.startsWith(root+sep)) throw Error('Invalid path')
    res.setHeader('Content-Type',(types[extname(file)]||'text/plain')+'; charset=utf-8')
    const body = await readFile(file)
    res.end(body)
  } catch {
    missing.push(path)
    res.writeHead(404).end()
  }
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const origin = 'http://127.0.0.1:'+server.address().port
const chrome = spawn(chromePath,['--headless=new','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+temporary,'about:blank'],{stdio:'ignore'})
chrome.on('error',error=>console.error(error))
let socket
try {
  let port
  for (let i=0;i<100&&!port;i++) {
    try { port = (await readFile(join(temporary,'DevToolsActivePort'),'utf8')).split('\n')[0] }
    catch { await new Promise(r=>setTimeout(r,100)) }
  }
  assert.ok(port,'DevTools did not start')
  const tabs = await fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json())
  socket = new WebSocket(tabs.find(tab=>tab.type==='page').webSocketDebuggerUrl)
  await once(socket,'open')
  let seq = 0
  const pending = new Map()
  const exceptions = []
  const consoleErrors = []
  socket.addEventListener('message',event=>{
    const msg=JSON.parse(event.data)
    if (msg.id) {
      const job=pending.get(msg.id)
      pending.delete(msg.id)
      if (msg.error) job?.reject(Error(msg.error.message))
      else job?.resolve(msg.result)
    }
    if (msg.method==='Runtime.exceptionThrown') exceptions.push(msg.params.exceptionDetails)
    if (msg.method==='Runtime.consoleAPICalled'&&msg.params.type==='error') consoleErrors.push(msg.params.args)
  })
  const cdp = (method,params={}) => new Promise((resolve,reject)=>{
    const id=++seq
    pending.set(id,{resolve,reject})
    socket.send(JSON.stringify({id,method,params}))
  })
  await cdp('Runtime.enable')
  await cdp('Page.enable')
  await cdp('Network.enable')
  await cdp('Network.setBlockedURLs',{urls:['https://*','http://www.*']})
  const run=async expression=>{
    const response=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
    assert.ok(!response.exceptionDetails,JSON.stringify(response.exceptionDetails))
    return response.result.value
  }
  const wait=async condition=>{
    for(let i=0;i<100;i++){
      try { if(await run(condition)) return } catch {}
      await new Promise(r=>setTimeout(r,50))
    }
    assert.fail('Timed out: '+condition)
  }
  const open=async (path,ready)=>{
    const url=origin+'/'+path
    await cdp('Page.navigate',{url})
    await wait('location.href === '+JSON.stringify(url)+' && ('+ready+')')
  }
  const set=(id,value,event='change')=>run(`document.getElementById(${JSON.stringify(id)}).value=${JSON.stringify(value)};
    document.getElementById(${JSON.stringify(id)}).dispatchEvent(new Event(${JSON.stringify(event)}))`)
  for(const [width,height] of [[1366,900],[320,740],[390,844],[430,932]]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500})
    await open('index.html','document.querySelector("#list .card")')
    assert.equal(await run('document.querySelector("#q").placeholder === "曲名／ボカロP／ボカロで検索"'),true)
    const total=await run('document.querySelectorAll("#list .card").length')
    assert.ok(total>=17)
    assert.equal(await run('document.documentElement.scrollWidth <= innerWidth'),true)
    for (const keyword of ['VOCALOID','バラード','かっこいい']) {
      await set('q',keyword,'input')
      assert.equal(await run('document.querySelectorAll("#list a").length'),0)
    }
    await set('q','','input')
    const firstNew=await run('document.querySelector("#list a").href')
    await set('sort','old')
    assert.notEqual(await run('document.querySelector("#list a").href'),firstNew)
    await set('sort','kana')
    assert.equal(await run('[...document.querySelectorAll("#list .reading")].map(x=>x.textContent).every((x,i,a)=>i===0||a[i-1].localeCompare(x,"ja")<=0)'),true)
    await set('q','しゃるる','input')
    assert.equal(await run('document.querySelectorAll("#list a").length'),1)
    assert.equal(await run('document.querySelector("#list a").href.endsWith("id=charles")'),true)
    assert.equal(await run('document.querySelector("#list .reading") === null'),true)
    await set('q','','input')
    for (const keyword of ['melt','meruto','meluto']) {
      await set('q',keyword,'input')
      assert.equal(await run('document.querySelectorAll("#list a").length'),1)
      assert.equal(await run('document.querySelector("#list a").href.endsWith("id=melt")'),true)
    }
    await set('q','','input')
    for (const keyword of ['shoujo rei','syouzyorei','shōjo rei','shoojo-rei']) {
      await set('q',keyword,'input')
      assert.equal(await run('document.querySelectorAll("#list a").length'),1)
      assert.equal(await run('document.querySelector("#list a").href.endsWith("id=syouzyorei")'),true)
    }
    await set('q','','input')
    await set('q','ＲＯＫＩ','input')
    assert.equal(await run('document.querySelectorAll("#list a").length'),1)
    await set('genre','ロック')
    assert.equal(await run('document.querySelectorAll("#list a").length'),1)
    await set('feature','かっこいい')
    assert.equal(await run('document.querySelectorAll("#list a").length'),1)
    await set('tag','可不')
    assert.equal(await run('document.querySelectorAll("#list a").length'),0)
    await run('document.querySelector("#themeToggle").click()')
    assert.equal(await run('localStorage.getItem("vocalog-theme") === document.documentElement.dataset.theme'),true)
    const savedTheme=await run('document.documentElement.dataset.theme')
    await open('index.html','document.querySelector("#list .card")')
    assert.equal(await run('document.documentElement.dataset.theme === '+JSON.stringify(savedTheme)),true)
    assert.equal(await run('document.querySelector("#themeToggle").textContent === (document.documentElement.dataset.theme === "dark" ? "🩷" : "💜")'),true)
    await open('song.html?id=noda','document.querySelector(".videoPreviewButton, iframe")')
    assert.equal(await run(`document.querySelectorAll('a[href*="vocal.html?id="]').length`),3)
    await open('song.html?id=ikiru','document.querySelector(".videoPreviewButton")')
    assert.equal(await run('document.querySelector(".videoPreview iframe") === null'),true)
    assert.equal(await run('document.querySelector(".videoPreviewImage").src.includes("i.ytimg.com/vi/")'),true)
    await run('document.querySelector(".videoPreviewButton").click()')
    assert.equal(await run('document.querySelector(".videoPreview iframe").src.includes("autoplay=0")'),true)
    assert.equal(await run('!document.querySelector("main").textContent.includes("Remake ver.") && document.querySelector("main").textContent.includes("歌詞")'),true)
    await open('song.html?id=melt','document.querySelector(".videoPreviewButton, iframe")')
    assert.equal(await run('!document.querySelector(".dateLabel").textContent.includes("4:16")'),true)
    await open('song.html?id=viran-flower-teniwoha','document.title.startsWith("ヴィラン")')
    await open('song.html?id=unknown','document.querySelector("main").textContent.includes("見つかりません")')
    await open('recommend.html','document.querySelectorAll("#recTag option").length === 11')
    assert.equal(await run('document.querySelector("#recTag").value === ""'),true)
    assert.equal(await run('document.querySelector("#recTag option").textContent === "特徴"'),true)
    assert.equal(await run('document.querySelectorAll("#tagList a").length === Number.parseInt(document.querySelector("#tagHint").textContent,10)'),true)
    await set('recTag','中毒性')
    assert.ok(await run('document.querySelectorAll("#tagList a").length')>0)
    assert.equal(await run('document.querySelector("#tagHint").textContent === document.querySelectorAll("#tagList a").length + "曲"'),true)
    assert.equal(await run('!document.querySelector("#tagHint").textContent.includes("おすすめ")'),true)
    await open('new.html','document.querySelector(".archiveItem")')
    await open('vocals.html','document.querySelector("#list a")')
    assert.equal(await run('document.querySelector("#q").placeholder === "名前・エンジンで検索"'),true)
    await set('q','Zundamon','input')
    assert.equal(await run('document.querySelectorAll("#list a").length'),1)
    await open('vocal.html?id=Zundamon','document.title.startsWith("ずんだもん")')
    assert.equal(await run('document.querySelector("main").textContent.includes("VOICEVOX") && document.querySelector("main").textContent.includes("NEUTRINO")'),true)
    await open('producers.html','document.querySelector("#list a")')
    assert.equal(await run('document.querySelectorAll(".producerControls label").length'),0)
    assert.equal(await run('getComputedStyle(document.querySelector(".producerControls")).gap !== "normal"'),true)
    assert.equal(await run('document.querySelectorAll(".producerControl").length'),2)
    assert.equal(await run('innerWidth < 900 || Math.abs(document.querySelectorAll(".producerControl")[0].getBoundingClientRect().width - document.querySelectorAll(".producerControl")[1].getBoundingClientRect().width) < 2'),true)
    assert.equal(await run('Math.abs(document.querySelector("#sort").getBoundingClientRect().top - document.querySelector("#q").getBoundingClientRect().top) < 2'),true)
    for (const keyword of ['ichirokuyon','itiroku yon']) {
      await set('q',keyword,'input')
      assert.equal(await run('document.querySelectorAll("#list a").length'),1)
      assert.equal(await run('document.querySelector("#list a").href.endsWith("id=164")'),true)
    }
    await set('q','yonzyu metoru pi','input')
    assert.equal(await run('document.querySelectorAll("#list a").length'),1)
    assert.equal(await run('document.querySelector("#list a").href.endsWith("id=40mp")'),true)
    await set('q','','input')
    for (const [mode,id] of [['new','anythingbecomemoe'],['old','osterproject']]) {
      await set('sort',mode)
      assert.equal(await run('document.querySelector("#list a").href.endsWith("id='+id+'")'),true)
    }
    await open('producer.html?id=mizunoatsu','document.querySelector("#songs a")')
    assert.equal(await run('document.querySelector("#content").textContent.includes("2019")'),true)
    await open('history.html','document.querySelector("#list .card")')
    assert.equal(await run('document.querySelector("#list h2").textContent.startsWith("2022年 -")'),true)
    assert.equal(await run('document.querySelector("#list .muted").textContent.startsWith("5月20日、")'),true)
    await set('year','2022')
    assert.equal(await run('[...document.querySelectorAll("#list h2")].every(x=>x.textContent.startsWith("2022"))'),true)
    await open('request.html','document.querySelector("main a")')
    assert.equal(await run('document.querySelector("main a").href.startsWith("https://forms.gle/")'),true)
    assert.equal(await run('!document.querySelector("main a[href*=vocalog_jp]")'),true)
    await open('contact.html','document.querySelector(".nav [aria-current]")')
    assert.equal(await run('document.querySelector("main a").href'), 'https://x.com/vocalog_jp')
    assert.equal(await run('document.querySelectorAll(".nav a").length'),8)
    assert.equal(await run('new Set([...document.querySelectorAll(".nav a")].map(a=>a.offsetTop)).size'),width<900?2:1)
    console.log(width+' px: navigation, lists, filters, sorts, detail pages, theme and legacy links passed')
  }
  assert.deepEqual(missing,[])
  assert.deepEqual(exceptions,[])
  assert.deepEqual(consoleErrors,[])
  console.log('No local 404s, uncaught JavaScript exceptions or console.error calls.')
} finally {
  socket?.close()
  const exiting=once(chrome,'exit').catch(()=>{})
  chrome.kill()
  await Promise.race([exiting,new Promise(r=>setTimeout(r,2000))])
  server.close()
  await rm(temporary,{recursive:true,force:true,maxRetries:3}).catch(()=>{})
}

