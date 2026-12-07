import vm from "node:vm"

import assert from 'node:assert/strict'
import {readFile, readdir, access} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {matchesSearch, romanizeKana} from '../catalog.js'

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
const published=data.filter(s=>(s.publicationStatus ?? 'published')==='published')
const expected=published.length
assert.ok(matchesSearch('バラード', 'ﾊﾞﾗｰﾄﾞ'))
assert.ok(!matchesSearch('ハラード', 'バラード'))
const variantRules = [
  [/sha/g,'sya'],[/shu/g,'syu'],[/sho/g,'syo'],
  [/cha/g,'tya'],[/chu/g,'tyu'],[/cho/g,'tyo'],
  [/cha/g,'cya'],[/chu/g,'cyu'],[/cho/g,'cyo'],
  [/ja/g,'jya'],[/ju/g,'jyu'],[/jo/g,'jyo'],
  [/ja/g,'zya'],[/ju/g,'zyu'],[/jo/g,'zyo'],
  [/shi/g,'si'],[/chi/g,'ti'],[/tsu/g,'tu'],[/fu/g,'hu'],[/ji/g,'zi'],[/r/g,'l']
]
const variants = value => {
  let values = new Set([value])
  for(const [pattern,replacement] of variantRules){
    values = new Set([...values,...[...values].map(item=>item.replace(pattern,replacement))])
  }
  return values
}
for(const song of published){
  const romaji=romanizeKana(song.titleKana)
  for(const variant of variants(romaji)) assert.ok(matchesSearch(romaji,variant),`${song.id}: ${variant}`)
}
const producerData=JSON.parse(await read('data/producers.json'))
for(const producer of producerData.filter(item=>item.nameKana)){
  const romaji=romanizeKana(producer.nameKana)
  for(const variant of variants(romaji)) assert.ok(matchesSearch(romaji,variant),`${producer.id}: ${variant}`)
}
assert.match(await read('index.html'),/placeholder="曲名／ボカロP／ボカロで検索"/)
assert.match(await read('vocals.html'),/placeholder="名前・エンジンで検索"/)
const producersHtml=await read('producers.html')
assert.doesNotMatch(producersHtml,/<label/)
assert.match(producersHtml,/aria-label="並べ替え"/)
assert.match(producersHtml,/aria-label="ボカロP検索"/)
await page('index','','songlist')
for (const keyword of ['はつねみく','ハツネミク','hatunemiku','hatsunemiku','テルユアワールド','てるゆあわーるど']) {
  element('q').fire('input',keyword)
  assert.match(element('list').html,/song\.html\?id=tellYourWorld/)
}
element('q').fire('input','')
assert.equal(element('count').textContent,expected+' 曲')
const filterValues = id => element(id).options.map(option => option.value)
assert.equal(element('genre').options.length,11)
assert.ok(filterValues('genre').includes('恋愛'))
assert.ok(!filterValues('tag').includes('恋愛'))
assert.equal(element('feature').options.length,10)
assert.ok(filterValues('tag').includes('可不'))
assert.deepEqual(filterValues('tag').filter(value =>
  [...filterValues('genre'), ...filterValues('feature')].includes(value)
), [])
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
for(const keyword of ['melt','meruto','meluto']){
  element('q').fire('input',keyword)
  assert.equal(element('count').textContent,'1 曲')
  assert.match(element('list').html,/song\.html\?id=melt/)
}
element('q').fire('input','')
for(const keyword of ['shoujo rei','syouzyorei','shōjo rei','shoojo-rei']){
  element('q').fire('input',keyword)
  assert.equal(element('count').textContent,'1 曲')
  assert.match(element('list').html,/song\.html\?id=syouzyorei/)
}
element('q').fire('input','')
element('q').fire('input','ＲＯＫＩ')
assert.equal(element('count').textContent,'1 曲')
element('genre').fire('change','ロック')
element('feature').fire('change','かっこいい')
assert.equal(first(),'roki')
element('tag').fire('change','可不')
assert.equal(element('count').textContent,'0 曲')
assert.equal(element('list').html,'')
const recommendedCount=published.filter(song=>song.recommended).length
await page('recommend')
assert.match(element('recTag').html,/中毒性/)
assert.match(element('recTag').html,/<option value="">特徴<\/option>/)
assert.equal(element('recTag').value,'')
assert.equal(element('tagHint').textContent,recommendedCount+'曲')
assert.equal((element('tagList').html.match(/song\.html\?id=/g)||[]).length,recommendedCount)
element('recTag').fire('change','中毒性')
assert.match(element('tagList').html,/roki/)
const addictiveCount=published.filter(song=>song.recommended && song.recommendTags.includes('中毒性')).length
assert.equal(element('tagHint').textContent,addictiveCount+'曲')
assert.doesNotMatch(element('tagHint').textContent,/おすすめ/)
await page('new')
assert.match(element('archive').html,/new\.html\?month=/)
await page('history')
const historyData=JSON.parse(await read('data/history.json'))
assert.ok(historyData[0].date < historyData.at(-1).date)
assert.match(element('list').html,/^\s*<div class="card">\s*<h2 class="title">2022年 -/)
assert.match(element('list').html,/<p class="muted">5月20日、/)
assert.doesNotMatch(element('list').html,/<h2 class="title">2022年5月20日/)
element('year').fire('change','2022')
assert.match(element('list').html,/2022/)
element('year').fire('change','')
for (const query of ['はつねみく','ハツネミク','hatunemiku','hatsunemiku','せんぼんざくら','ユーチューブ']) {
  element('q').fire('input',query)
  assert.notEqual(element('list').html.trim(),'')
}
await page('vocals')
element('q').fire('input','OtomatiUna')
assert.match(element('list').html,/vocal\.html\?id=otomachiUna/)
element('q').fire('input','hatunemiku')
assert.match(element('list').html,/vocal\.html\?id=hatsuneMiku/)
element('q').fire('input','Zundamon')
assert.equal(element('count').textContent,'1 件')
await page('vocal','?id=Zundamon')
assert.match(element('content').html,/NEUTRINO/)
assert.match(element('content').html,/VOICEVOX/)
await page('producers')
assert.match(element('list').html,/繊細で透明感のあるメロディ/)
element('q').fire('input','繊細で透明感のあるメロディ')
assert.doesNotMatch(element('list').html,/producer\.html\?id=mizunoatsu/)
for(const keyword of ['ichirokuyon','itiroku yon']){
  element('q').fire('input',keyword)
  assert.equal(element('count').textContent,'1 人')
  assert.match(element('list').html,/producer\.html\?id=p164/)
}
element('q').fire('input','yonzyu metoru pi')
assert.equal(element('count').textContent,'1 人')
assert.match(element('list').html,/producer\.html\?id=p40mP/)
element('q').fire('input','')
element('sort').fire('change','new')
assert.match(element('list').html,/^\s*<a[^>]*id=mizunoatsu/)
element('sort').fire('change','old')
assert.match(element('list').html,/^\s*<a[^>]*id=hachi/)
await page('producer','?id=mizunoatsu')
assert.match(element('content').html,/2019/)
assert.match(element('songs').html,/ikiru/)
assert.equal(element('songsNote').textContent,'')
await page('producer','?id=kurousaP')
assert.match(element('songs').html,/senbonzakura/)
assert.equal(element('songsNote').textContent,'')
for(const s of published){
  await page('song','?id='+encodeURIComponent(s.id))
  assert.ok(element('content').html.includes('iframe'),s.id)
  assert.ok(element('content').html.includes('producer.html?id='),s.id)
}
await page('song','?id=viran-flower-teniwoha')
assert.match(element('content').html,/ヴィラン/)
await page('song','?id='+encodeURIComponent(data.find(s=>(s.publicationStatus ?? 'published')!=='published').id))
assert.match(element('content').textContent,/見つかりません/)
await page('song','?id=ikiru')
assert.doesNotMatch(element('content').html,/Remake ver\./)
assert.match(element('content').html,/>歌詞</)
await page('song','?id=melt')
assert.doesNotMatch(element('content').html,/4:16/)
assert.match(await read('request.html'),/https:\/\/forms.gle\//)
console.log('Passed local asset checks, JS syntax, catalog events, '+expected+' published song details, old IDs and unpublished access.')

