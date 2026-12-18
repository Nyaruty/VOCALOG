import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { pageTemplates } from "../page-templates.js"

const listeners = new Map()
const windowListeners = new Map()
let url = new URL("https://vocalog.jp/request.html")
const fallbacks = []
globalThis.location = {
  get href(){return url.href},
  get origin(){return url.origin},
  get search(){return url.search},
  assign(href){fallbacks.push(href)},
  reload(){fallbacks.push("reload")}
}
globalThis.window = {
  scrollX:0,scrollY:112,
  scrollTo(x,y){this.scrollX=x;this.scrollY=y},
  addEventListener(type,fn){windowListeners.set(type,fn)}
}
const entries = [{state:null,url:url.href}]
let index = 0
globalThis.history = {
  get state(){return entries[index].state},
  replaceState(state,_,href){entries[index]={state,url:href};url=new URL(href)},
  pushState(state,_,href){entries.splice(++index);entries.push({state,url:href});url=new URL(href)},
  back(){url=new URL(entries[--index].url);windowListeners.get("popstate")()},
  forward(){url=new URL(entries[++index].url);windowListeners.get("popstate")()}
}
class Control {
  constructor(value=""){this.value=value;this.innerHTML="";this.textContent="";this.listeners={};this.children=[];this.attrs={}}
  append(child){this.children.push(child)}
  appendChild(child){this.append(child)}
  setAttribute(key,value){this.attrs[key]=value}
  addEventListener(event,fn){this.listeners[event]=fn}
  fire(event,value){this.value=value;this.listeners[event]()}
  remove(){}
}
let main
class Main {
  constructor(markup=""){this.innerHTML=markup}
  set innerHTML(markup){
    this.markup=markup
    this.controls=new Map([...markup.matchAll(/\bid="([^"]+)"/g)].map(match=>[match[1],new Control(match[1]==="sort"?"new":"")]))
  }
  get innerHTML(){return this.markup}
  querySelector(selector){return selector.startsWith("#")?this.controls.get(selector.slice(1)):null}
  replaceWith(next){assert.equal(this,main);main=next}
  prepend(child){this.controls.set(child.id,child)}
}
const initial = new Main(pageTemplates.request.main)
main=initial
const header={innerHTML:'<a aria-current="page" href="./request.html">リクエスト</a>'}
const meta = new Map()
globalThis.document = {
  title:"リクエスト - VOCALOG",
  documentElement:{getAttribute:()=> "dark"},
  head:{
    querySelector(selector){return meta.get(selector)},
    append(node){meta.set(node.attrs.name ? 'meta[name="description"]' : 'link[rel="canonical"]',node)}
  },
  createElement(tag){return tag==="main"?new Main():new Control()},
  querySelector(selector){
    if(selector==="main") return main
    if(selector==='.nav a[aria-current="page"]') return {getAttribute:()=>header.innerHTML.match(/aria-current="page" href="([^"]+)"/)?.[1]}
  },
  getElementById(id){
    if (id==="header")return header
    if (id==="navigationError")return main.querySelector("#navigationError")
    return null
  },
  addEventListener(type,fn){listeners.set(type,fn)}
}
let release
const gate = new Promise(resolve=>{release=resolve})
const fetched=[]
let failHistory=true
globalThis.fetch=async path=>{
  fetched.push(path)
  await gate
  if(path.endsWith("history.json")&&failHistory) return {ok:false,status:503}
  return {ok:true,json:async()=>JSON.parse(await readFile(new URL("../"+path,import.meta.url),"utf8"))}
}
await import("../app.js")
const {openPage}=await import("../detail-navigation.js")
const address=path=>new URL(path,"https://vocalog.jp/")
const waitFor=async predicate=>{
  for(let i=0;i<100;i++){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,5))}
  assert.fail("Timed out")
}
const click=path=>{
  const anchor={href:address(path).href,target:"",hasAttribute:()=>false}
  const event={target:{closest:()=>anchor},button:0,preventDefault(){this.defaultPrevented=true}}
  listeners.get("click")(event)
  assert.equal(event.defaultPrevented,true)
}
click("index.html")
await waitFor(()=>fetched.length===4)
assert.equal(main,initial)
assert.equal(url.pathname,"/request.html")
assert.equal(window.scrollY,112)
release()
await waitFor(()=>url.pathname==="/index.html")
const list=main
assert.match(list.querySelector("#list").innerHTML,/song\.html\?id=/)
assert.match(list.querySelector("#count").textContent,/曲/)
assert.equal(window.scrollY,0)
list.querySelector("#q").fire("input","メルト")
assert.match(list.querySelector("#list").innerHTML,/id=melt/)
window.scrollY=87
click("producers.html")
await waitFor(()=>url.pathname==="/producers.html")
assert.match(main.querySelector("#list").innerHTML,/producer\.html\?id=/)
history.back()
assert.equal(main,list)
assert.equal(window.scrollY,87)
assert.equal(list.querySelector("#q").value,"メルト")
assert.match(list.querySelector("#list").innerHTML,/id=melt/)
history.forward()
assert.equal(url.pathname,"/producers.html")
assert.match(main.querySelector("#count").textContent,/人/)
const producerList=main
await openPage(address("history.html"),"history")
assert.equal(main,producerList)
assert.equal(url.pathname,"/producers.html")
assert.match(main.querySelector("#navigationError").textContent,/もう一度/)
failHistory=false
await openPage(address("history.html"),"history")
assert.match(main.querySelector("#list").innerHTML,/初音ミク/)
main.querySelector("#q").fire("input","初音ミク")
assert.match(main.querySelector("#count").textContent,/件/)
await openPage(address("vocals.html"),"vocals")
assert.match(main.querySelector("#list").innerHTML,/vocal\.html\?id=/)
await openPage(address("new.html?month=2026-10"),"new")
assert.match(main.querySelector("#sub").textContent,/2026-10/)
assert.match(main.querySelector("#weekCount").textContent,/100 曲/)
await openPage(address("recommend.html"),"recommend")
assert.match(main.querySelector("#tagHint").textContent,/曲/)
main.querySelector("#recTag").fire("change","エモい")
assert.match(main.querySelector("#tagHint").textContent,/曲/)
await openPage(address("song.html?id=melt"),"song")
assert.match(main.innerHTML,/メルト/)
await openPage(address("producer.html?id=ryo"),"producer")
assert.match(main.innerHTML,/代表曲/)
await openPage(address("vocal.html?id=hatsunemiku"),"vocal")
assert.match(main.innerHTML,/初音ミク/)
await openPage(address("contact.html"),"contact")
assert.match(main.innerHTML,/公式X/)
await Promise.all([openPage(address("index.html"),"index"),openPage(address("request.html"),"request")])
assert.match(main.innerHTML,/楽曲リクエスト/)
assert.equal(url.pathname,"/request.html")
assert.deepEqual(fallbacks,[])
for(const key of ["songs","producers","vocals","config"]) assert.equal(fetched.filter(path=>path.endsWith(key+".json")).length,1)
assert.equal(fetched.filter(path=>path.endsWith("history.json")).length,2)
console.log("All list/detail pages, delayed data, history, error recovery, filtered back/forward page, theme and rapid clicks passed.")
