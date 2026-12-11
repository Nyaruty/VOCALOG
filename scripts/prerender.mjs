// Generate initial list markup from the same rendering code used in the browser.
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { escapeHtml, headerHtml } from '../app.js'
const root = new URL('../', import.meta.url)
const dest = resolve(process.argv[2] || '_site')
const pages = {index:'songlist', producers:'producers', vocals:'vocals', history:'history', recommend:'recommend',new:'new'}
class Control {
  constructor(value=''){ this.value=value; this.innerHTML=''; this.textContent='' }
  append(){} appendChild(){} addEventListener(){}
}
globalThis.fetch = async path => ({ok:true,json:async()=>JSON.parse(await readFile(new URL(path,root),'utf8'))})
for(const [page,script] of Object.entries(pages)){
  const path=resolve(dest,page+'.html')
  let html=await readFile(path,'utf8')
  const controls=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Control(m[1]==='sort'?'new':'')]))
  globalThis.document={getElementById:id=>controls.get(id),createElement:()=>new Control(),documentElement:{getAttribute:()=> 'light'}}
  globalThis.location={search:''}
  // The modules start their async main functions on import. Wait for their data render.
  const countId=page==='recommend'?'tagHint':page==='new'?'weekCount':'count'
  await import(new URL(script+'.js',root))
  for(let i=0;!controls.get(countId).textContent && i<500;i++) await new Promise(r=>setTimeout(r,10))
  if(!controls.get(countId).textContent) throw new Error('Prerender failed: '+page)
  const ids=page==='recommend'?['tagHint','tagList']:page==='new'?['sub','weeklyPicks','weekCount','weekList','archive']:['count','list']
  for(const id of ids){
    const control=controls.get(id)
    const pattern=new RegExp(`(<(?:div|p)\\b[^>]*\\bid="${id}"[^>]*>)(</(?:div|p)>)`)
    if(!pattern.test(html)) throw new Error('Missing empty target: '+id)
    html=html.replace(pattern,(_,start,end)=>start+(control.innerHTML||escapeHtml(control.textContent))+end)
  }
  await writeFile(path,html)
  console.log(page,controls.get(countId).textContent)
}

// Embed only the data each page needs, in the same HTML response. No separate data round trip.
const dependencies={index:['songs','producers','vocals','config'],new:['songs','producers','vocals'],recommend:['songs','producers','vocals','config'],song:['songs','producers','vocals'],producer:['songs','producers','vocals'],vocal:['songs','producers','vocals'],producers:['producers'],vocals:['vocals'],history:['history'],request:[],contact:[]}
const active={index:'songs',song:'songs',producer:'producers',vocal:'vocals'}
for(const [page,keys] of Object.entries(dependencies)){
 const path=resolve(dest,page+'.html')
 let html=await readFile(path,'utf8')
 html=html.replace('<div id="header"></div>',()=>'<div id="header">'+headerHtml(active[page]||page)+'</div><script>if(document.documentElement.getAttribute("data-theme")=="dark"){const b=document.getElementById("themeToggle");b.textContent="🩷";b.setAttribute("aria-label","ライトモードに切り替え")}</script>')
 html=html.replace(/<link rel="preload" as="fetch"[^>]*>\s*/g,'')
 let payload=''
 for(const key of keys){
  const data=JSON.stringify(JSON.parse(await readFile(new URL('data/'+key+'.json',root),'utf8'))).replace(/</g,'\\u003c')
  payload+=`<script type="application/json" id="data-${key}">${data}</script>\n`
 }
 html=html.replace(/<script type="module" src=/,()=>payload+'<script type="module" src=')
 await writeFile(path,html)
}
