import vm from "node:vm"

import assert from 'node:assert/strict'
import {readFile, readdir, access} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'

const root = new URL('../',import.meta.url)
const read = path => readFile(new URL(path,root),'utf8')
let elements
let errors
class Control {
  constructor(value='') { this.value=value; this.html=''; this.textContent=''; this.events={}; this.options=[] }
  get innerHTML(){return this.html}
  set innerHTML(html){this.html=html}
  append(x){this.options.push(x)}
  appendChild(x){this.options.push(x)}
  addEventListener(type,cb){this.events[type]=cb}
  fire(type,value){this.value=value;this.events[type]()}
  querySelector(){return {hidden:false}}
  insertAdjacentHTML(_,html){this.html+=html}
}
globalThis.fetch=async path=>{
  try{const content=await read(path);return {ok:true,json:async()=>JSON.parse(content)}}
  catch{return {ok:false,status:404}}
}
function element(id){return elements.get(id)}
function sandbox(html,search=''){
  elements=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Control(m[1]==='sort'&&html.includes('ジャンルを選ぶ')?'new':'')]))
  errors=[]
  globalThis.location={search}
  globalThis.document={getElementById:element,createElement:()=>new Control(),body:new Control()}
}
async function page(name,search='',script=name){
  const html=await read(name+'.html')
  sandbox(html,search)
  const capture=console.error
  console.error=(...args)=>errors.push(args)
  try{
    if (offline) {
      document.currentScript = {dataset:{page:script}}
      vm.runInThisContext(await read("assets/offline.js"))
    } else {
      await import(new URL(script+".js?run="+(++run),root))
    }
    for(let i=0;i<20;i++) await new Promise(r=>setTimeout(r,5))
    assert.deepEqual(errors,[])
  }finally{console.error=capture}
}
let run=0
const offline = process.argv.includes("--offline")
if (offline) {
  globalThis.fetch = () => { throw Error("Offline test must not call fetch") }
  vm.runInThisContext(await read("assets/catalog-data.js"))
}
const files=await readdir(root)
for(const file of files.filter(f=>f.endsWith('.html'))){
  const html=await read(file)
  assert.match(html,/<meta name="viewport"/)
  for(const match of html.matchAll(/(?:src|href)="(\.\/[^"#?]+)"/g)) await access(new URL(match[1],root))
}
for(const file of files.filter(f=>f.endsWith('.js'))) execFileSync(process.execPath,['--check',new URL(file,root).pathname.replace(/^\/(\w:)/,'$1')])
const data=JSON.parse(await read('data/songs.json'))
const published=data.filter(s=>s.publicationStatus==='published')
const expected=published.length
assert.match(await read('index.html'),/placeholder="曲名 \/ ボカロP \/ ボカロで検索"/)
assert.match(await read('vocals.html'),/placeholder="名前・エンジンで検索"/)
const producersHtml=await read('producers.html')
assert.doesNotMatch(producersHtml,/<label/)
assert.match(producersHtml,/aria-label="並べ替え"/)
assert.match(producersHtml,/aria-label="ボカロP検索"/)
await page('index','','songlist')
assert.equal(element('count').textContent,expected+' 曲')
assert.equal(element('genre').options.length,10)
assert.equal(element('feature').options.length,10)
for(const keyword of ['VOCALOID','バラード','かっこいい']){
  element('q').fire('input',keyword)
  assert.equal(element('count').textContent,'0 曲')
}
element('q').fire('input','')
const first=()=>element('list').html.match(/song\.html\?id=([^"]+)/)[1]
const newest=first()
element('sort').fire('change','old')
assert.notEqual(first(),newest)
element('sort').fire('change','kana')
assert.equal(first(),[...published].sort((a,b)=>a.titleKana.localeCompare(b.titleKana,'ja')||a.title.localeCompare(b.title,'ja'))[0].id)
element('q').fire('input','しゃるる')
assert.equal(element('count').textContent,'1 曲')
assert.match(element('list').html,/song\.html\?id=charles/)
assert.doesNotMatch(element('list').html,/class="reading"/)
element('q').fire('input','')
element('q').fire('input','ＲＯＫＩ')
assert.equal(element('count').textContent,'1 曲')
element('genre').fire('change','ロック')
element('feature').fire('change','かっこいい')
assert.equal(first(),'roki')
element('tag').fire('change','可不')
assert.equal(element('count').textContent,'0 曲')
await page('recommend')
assert.match(element('recTag').html,/中毒性/)
element('recTag').fire('change','中毒性')
assert.match(element('tagList').html,/roki/)
await page('new')
assert.match(element('archive').html,/new\.html\?week=/)
await page('history')
const historyData=JSON.parse(await read('data/history.json'))
assert.ok(historyData[0].date < historyData.at(-1).date)
assert.match(element('list').html,/^\s*<div class="card">\s*<h2 class="title">2022年 -/)
assert.match(element('list').html,/<p class="muted">5月20日、/)
assert.doesNotMatch(element('list').html,/<h2 class="title">2022年5月20日/)
element('year').fire('change','2022')
assert.match(element('list').html,/2022/)
await page('vocals')
element('q').fire('input','Zundamon')
assert.equal(element('count').textContent,'1 件')
await page('vocal','?id=Zundamon')
assert.match(element('content').html,/NEUTRINO/)
assert.match(element('content').html,/VOICEVOX/)
await page('producers')
element('sort').fire('change','new')
assert.match(element('list').html,/^\s*<a[^>]*id=mizunoatsu/)
element('sort').fire('change','old')
assert.match(element('list').html,/^\s*<a[^>]*id=hachi/)
await page('producer','?id=mizunoatsu')
assert.match(element('content').html,/2019/)
assert.match(element('songs').html,/ikiru/)
for(const s of published){
  await page('song','?id='+encodeURIComponent(s.id))
  assert.ok(element('content').html.includes('iframe'),s.id)
  assert.ok(element('content').html.includes('producer.html?id='),s.id)
}
await page('song','?id=viran-flower-teniwoha')
assert.match(element('content').html,/ヴィラン/)
await page('song','?id='+encodeURIComponent(data.find(s=>s.publicationStatus!=='published').id))
assert.match(element('content').textContent,/見つかりません/)
await page('song','?id=ikiru')
assert.doesNotMatch(element('content').html,/Remake ver\./)
assert.match(element('content').html,/>歌詞</)
assert.match(await read('request.html'),/https:\/\/forms.gle\//)
console.log('Passed local asset checks, JS syntax, catalog events, '+expected+' published song details, old IDs and unpublished access.')

