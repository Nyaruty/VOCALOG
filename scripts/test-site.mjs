
import assert from 'node:assert/strict'
import {readFile, readdir, access} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {matchesSearch, romanizeKana, songTitleMarkup} from '../catalog.js'
import {catalogExpectations} from './test-catalog-expectations.mjs'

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
    await import(new URL(script+".js?run="+(++run),root))
    for(let i=0;i<20;i++) await new Promise(r=>setTimeout(r,5))
    assert.deepEqual(errors,[])
  }finally{console.error=capture}
}
let run=0
const files=await readdir(root)
for(const file of files.filter(f=>f.endsWith('.html'))){
  const html=await read(file)
  if(/^google[0-9a-f]+\.html$/.test(file) && html.trim()===`google-site-verification: ${file}`) continue
  assert.match(html,/<meta name="viewport"/)
  for(const match of html.matchAll(/(?:src|href)="(\.\/[^"#?]+)"/g)) await access(new URL(match[1],root))
}
for(const file of files.filter(f=>f.endsWith('.js'))) execFileSync(process.execPath,['--check',new URL(file,root).pathname.replace(/^\/(\w:)/,'$1')])
const data=JSON.parse(await read('data/songs.json'))
// Standard song titles inherit the site font; uncommon Han uses one CJK face.
assert.equal(songTitleMarkup({id:'future-chinese-title',title:'汉語・繁體字'}),'<span class="songTitleText songTitleCjkFallback">汉語・繁體字</span>')
assert.equal(songTitleMarkup({id:'future-japanese-title',title:'新しい曲'}),'<span class="songTitleText">新しい曲</span>')
const titleCss=await read('styles.css')
assert.equal(songTitleMarkup({id:'any-new-song',title:'光的行宫'}),'<span class="songTitleText songTitleCjkFallback">光的行宫</span>')
assert.match(titleCss,/\.songTitleText\{\s*font-family:inherit;/)
assert.match(titleCss,/\.songTitleText\.songTitleCjkFallback\{\s*font-family:"VOCALOG Song Title"/)
assert.match(titleCss,/\.songTitleLine \.songTitleText\{\s*font-weight:inherit;/)
const songTitleFontFaces=[...titleCss.matchAll(/url\("(\.\/assets\/song-title-font\/[^"]+\.woff2)"\) format\("woff2"\);[^}]+unicode-range:([^;]+);/g)]
assert.ok(songTitleFontFaces.length>1)
const titleRanges=[]
for(const [,path,ranges] of songTitleFontFaces){
  await access(new URL(path,root))
  for(const range of ranges.split(',')){
    const [start,end=start]=range.replace(/^U\+/,'').split('-').map(value=>parseInt(value,16))
    assert.ok(Number.isFinite(start)&&Number.isFinite(end)&&start<=end)
    titleRanges.push([start,end])
  }
}
for(const character of '光的行宫日本語简体中文繁體龍龙汉'){
  const cp=character.codePointAt(0)
  assert.ok(titleRanges.some(([start,end])=>cp>=start&&cp<=end),character)
}
const published=data.filter(s=>(s.publicationStatus ?? 'published')==='published')
const expected=published.length
const catalog=await catalogExpectations(read)
const listIds=type=>[...element('list').html.matchAll(new RegExp(type+'\\.html\\?id=([^"&]+)','g'))].map(match=>decodeURIComponent(match[1]))
function checkSongSearch(query, targetId, filters={}){
  const ids=listIds('song')
  const wanted=catalog.songIds(query,filters)
  assert.deepEqual([...ids].sort(),[...wanted].sort(),query)
  assert.equal(element('count').textContent,wanted.length+' 曲',query)
  if(targetId) {
    const target=catalog.songs.find(song=>song.id===targetId)
    assert.equal(ids.includes(targetId),Boolean(target && wanted.includes(targetId)),query)
    if(target && Object.keys(filters).length===0) assert.ok(wanted.includes(targetId),query)
  }
}
function checkProducerSearch(query,targetId){
  const ids=listIds('producer')
  const wanted=catalog.producerIds(query)
  assert.deepEqual([...ids].sort(),[...wanted].sort(),query)
  assert.equal(element('count').textContent,wanted.length+' 人',query)
  if(catalog.producers.some(row=>row.id===targetId)) assert.ok(ids.includes(targetId),query)
}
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
  assert.match(element('list').html,/song\.html\?id=tellyourworld/)
}
element('q').fire('input','')
assert.equal(element('count').textContent,expected+' 曲')
checkSongSearch('')
const filterValues = id => element(id).options.map(option => option.value)
const filterConfig = JSON.parse(await read('data/config.json'))
assert.deepEqual(filterValues('tag'),filterConfig.tags)
assert.deepEqual(filterValues('genre'),filterConfig.genres)
assert.deepEqual(filterValues('feature'),filterConfig.recommendTags)
assert.ok(!filterValues('genre').includes('恋愛'))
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
for(const mode of ['new','old','kana']){
  element('sort').fire('change',mode)
  assert.deepEqual(listIds('song'),catalog.songOrder(mode),mode)
}
element('q').fire('input','しゃるる')
checkSongSearch('しゃるる','charles')
assert.doesNotMatch(element('list').html,/class="reading"/)
element('q').fire('input','')
for(const keyword of ['melt','meruto','meluto']){
  element('q').fire('input',keyword)
  checkSongSearch(keyword,'melt')
}
element('q').fire('input','')
for(const keyword of ['shoujo rei','syouzyorei','shōjo rei','shoojo-rei']){
  element('q').fire('input',keyword)
  checkSongSearch(keyword,'syouzyorei')
}
element('q').fire('input','')
element('q').fire('input','ＲＯＫＩ')
checkSongSearch('ＲＯＫＩ','roki')
element('genre').fire('change','ロック')
checkSongSearch('ＲＯＫＩ','roki',{genre:'ロック'})
element('feature').fire('change','かっこいい')
checkSongSearch('ＲＯＫＩ','roki',{genre:'ロック',feature:'かっこいい'})
element('tag').fire('change','可不')
checkSongSearch('ＲＯＫＩ','roki',{genre:'ロック',feature:'かっこいい',tag:'可不'})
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
// Derive the latest history year from published data so newly added events
// do not break otherwise valid catalog builds.
const publishedHistory=historyData.filter(item=>(item.publicationStatus ?? 'published')==='published')
const latestHistory=[...publishedHistory].sort((a,b)=>b.date.localeCompare(a.date))[0]
assert.ok(latestHistory)
const [latestYear,latestMonth,latestDay]=latestHistory.date.split('-')
assert.match(element('list').html,new RegExp('^\\s*<div class="card">\\s*<h2 class="title">'+latestYear+'年 -'))
assert.match(element('list').html,new RegExp('<p class="muted">0?'+Number(latestMonth)+'月0?'+Number(latestDay)+'日、'))
assert.doesNotMatch(element('list').html,/<h2 class="title">\d{4}年\d{1,2}月\d{1,2}日/)
element('year').fire('change',latestYear)
assert.match(element('list').html,new RegExp('<h2 class="title">'+latestYear+'年 -'))
assert.ok([...element('list').html.matchAll(/<h2 class="title">(\d{4})年 -/g)].every(m=>m[1]===latestYear))
element('year').fire('change','')
for (const query of ['はつねみく','ハツネミク','hatunemiku','hatsunemiku','せんぼんざくら','ユーチューブ']) {
  element('q').fire('input',query)
  assert.notEqual(element('list').html.trim(),'',query)
}
await page('vocals')
element('q').fire('input','OtomatiUna')
assert.match(element('list').html,/vocal\.html\?id=otomachiuna/)
element('q').fire('input','hatunemiku')
assert.match(element('list').html,/vocal\.html\?id=hatsunemiku/)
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
  checkProducerSearch(keyword,'164')
}
element('q').fire('input','yonzyu metoru pi')
checkProducerSearch('yonzyu metoru pi','40mp')
element('q').fire('input','')
for(const mode of ['new','old','kana']){
  element('sort').fire('change',mode)
  assert.deepEqual(listIds('producer'),catalog.producerOrder(mode),mode)
}
await page('producer','?id=mizunoatsu')
assert.match(element('content').html,/2019/)
assert.match(element('songs').html,/ikiru/)
assert.equal(element('songsNote').textContent,'')
await page('producer','?id=kurousaP')
assert.match(element('songs').html,/senbonzakura/)
assert.equal(element('songsNote').textContent,'')
for(const s of published){
  await page('song','?id='+encodeURIComponent(s.id))
  assert.equal(element('content').html.includes('iframe'),Boolean(s.links.youtube || s.links.niconico),s.id)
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

