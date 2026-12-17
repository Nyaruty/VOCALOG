import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"

let currentURL = new URL("https://vocalog.jp/index.html")
const locationFallbacks = []
globalThis.location = {
  get href(){ return currentURL.href },
  get origin(){ return currentURL.origin },
  get search(){ return currentURL.search },
  assign(url){ locationFallbacks.push(url) },
  reload(){ locationFallbacks.push("reload") }
}
const listeners = new Map()
const windowListeners = new Map()
globalThis.window = {
  scrollX:0,scrollY:275,
  scrollTo(x,y){ this.scrollX=x; this.scrollY=y },
  addEventListener(type,fn){ windowListeners.set(type,fn) }
}
const historyEntries = [{state:null,url:currentURL.href}]
let historyIndex = 0
globalThis.history = {
  get state(){return historyEntries[historyIndex].state},
  replaceState(state,_,url){ historyEntries[historyIndex]={state,url}; currentURL=new URL(url) },
  pushState(state,_,url){ historyEntries.splice(++historyIndex);historyEntries.push({state,url});currentURL=new URL(url) },
  back(){historyIndex--;currentURL=new URL(historyEntries[historyIndex].url);windowListeners.get("popstate")()},
  forward(){historyIndex++;currentURL=new URL(historyEntries[historyIndex].url);windowListeners.get("popstate")()}
}
let main
class Main {
  constructor(html=""){this.innerHTML=html}
  replaceWith(node){assert.equal(this,main);main=node}
  querySelector(){return null}
}
const originalMain = new Main('<input value="ロキ"><a>ロキ</a>')
main = originalMain
let header = {innerHTML:'<a aria-current="page" href="./index.html">曲</a>'}
globalThis.document = {
  title:"VOCALOG",
  documentElement:{getAttribute:()=> "dark"},
  head:{
    elements:new Map(),
    querySelector(selector){return this.elements.get(selector)},
    append(item){this.elements.set(item.selector,item)}
  },
  createElement:()=>new Main(),
  querySelector(selector){
    if(selector==="main") return main
    if(selector==='.nav a[aria-current="page"]'){
      return {getAttribute:()=>header.innerHTML.match(/aria-current="page" href="([^"]+)"/)?.[1]}
    }
  },
  getElementById:id=>id==="header"?header:null,
  addEventListener(type,fn){listeners.set(type,fn)}
}
let resolveFetch
const gate = new Promise(resolve => {resolveFetch=resolve})
let fetches=0
globalThis.fetch=async path=>{
  fetches++
  await gate
  return {ok:true,json:async()=>JSON.parse(await readFile(new URL("../"+path,import.meta.url),"utf8"))}
}
const { detailMain, prepareDetail } = await import("../detail-render.js")
const { setPageReady } = await import("../app.js")
let resolvePage
setPageReady(new Promise(resolve=>{resolvePage=resolve}))
const { openDetail, cancelDetailNavigation } = await import("../detail-navigation.js")
const waitFor = async predicate=>{
  for(let n=0;n<100;n++){if(predicate())return; await new Promise(r=>setTimeout(r,5))}
  assert.fail("Timed out")
}
const click=url=>{
  const anchor={href:url,target:"",hasAttribute:()=>false}
  const evt={target:{closest:()=>anchor},button:0,preventDefault(){this.defaultPrevented=true}}
  listeners.get("click")(evt)
  assert.ok(evt.defaultPrevented)
}
click("https://vocalog.jp/song.html?id=roki")
await waitFor(()=>fetches===3)
assert.equal(main,originalMain)
assert.equal(location.href,"https://vocalog.jp/index.html")
assert.equal(document.title,"VOCALOG")
assert.equal(window.scrollY,275)
resolveFetch()
await prepareDetail("song","roki")
assert.equal(main,originalMain)
assert.equal(location.href,"https://vocalog.jp/index.html")
resolvePage()
await waitFor(()=>location.search==="?id=roki")
assert.match(main.innerHTML,/songTitleText">ロキ/)
assert.match(main.innerHTML,/producer\.html\?id=/)
assert.equal(document.title,"ロキ - VOCALOG")
assert.equal(window.scrollY,0)
const songMain=main
const songScroll=140
window.scrollY=songScroll
await openDetail(new URL("https://vocalog.jp/producer.html?id=mikitoP"),"producer")
assert.match(main.innerHTML,/みきとP/)
assert.match(main.innerHTML,/代表曲/)
const producerMain=main
await openDetail(new URL("https://vocalog.jp/vocal.html?id=hatsunemiku"),"vocal")
assert.match(main.innerHTML,/初音ミク/)
assert.match(main.innerHTML,/代表曲/)
assert.equal(fetches,3)
const vocalMain=main
history.back()
assert.equal(main,producerMain)
history.back()
assert.equal(main,songMain)
assert.equal(window.scrollY,songScroll)
history.back()
assert.equal(main,originalMain)
assert.equal(window.scrollY,275)
assert.match(main.innerHTML,/value="ロキ"/)
history.forward()
assert.equal(main,songMain)
history.forward()
assert.equal(main,producerMain)
history.forward()
assert.equal(main,vocalMain)
assert.equal(document.title,"初音ミク - VOCALOG")
assert.match(header.innerHTML,/aria-current="page" href=".\/vocals.html"/)
assert.match(header.innerHTML,/🩷/)
const pending = openDetail(new URL("https://vocalog.jp/song.html?id=roki"),"song")
cancelDetailNavigation()
await pending
assert.equal(main,vocalMain)
await Promise.all([
  openDetail(new URL("https://vocalog.jp/song.html?id=roki"),"song"),
  openDetail(new URL("https://vocalog.jp/song.html?id=melt"),"song")
])
assert.match(main.innerHTML,/songTitleText">メルト/)
assert.equal(location.search,"?id=melt")
assert.deepEqual(locationFallbacks,[])
assert.match(detailMain(await prepareDetail("song","unknown")),/曲が見つかりませんでした/)
console.log("Delayed data: previous page retained; song/producer/vocal detail navigation, back/forward, scroll, theme, cache, cancelled and rapid clicks passed.")
