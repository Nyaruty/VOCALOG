import { headerHtml, waitPageReady } from "./app.js"
import { prepareDetail, detailCatalog, detailMain, loadThumbnail } from "./detail-render.js"

const entryKey = "vocalogDetailEntry"
const snapshots = new Map()
const session = Math.random().toString(36).slice(2)
let nextEntry = 0
let activeEntry
let revision = 0
let installed = false

function newEntry(){ return session + "-" + (++nextEntry) }

function activeNav(){
  const href = document.querySelector('.nav a[aria-current="page"]')?.getAttribute("href")
  return href === "./index.html" ? "songs" : href?.replace(/^\.\//,"").replace(/\.html$/,"") || "songs"
}

function snapshot(){
  return {
    main:document.querySelector("main"),
    title:document.title,
    active:activeNav(),
    description:document.head.querySelector('meta[name="description"]'),
    canonical:document.head.querySelector('link[rel="canonical"]'),
    scroll:{x:window.scrollX,y:window.scrollY}
  }
}

function show(view){
  const main = document.querySelector("main")
  if(main !== view.main) main.replaceWith(view.main)
  document.getElementById("header").innerHTML = headerHtml(view.active)
  document.title = view.title
  document.head.querySelector('meta[name="description"]')?.remove()
  document.head.querySelector('link[rel="canonical"]')?.remove()
  if(view.description) document.head.append(view.description)
  if(view.canonical) document.head.append(view.canonical)
  window.scrollTo(view.scroll.x,view.scroll.y)
}

export function cancelDetailNavigation(){ revision++ }

export function warmDetailNavigation(){
  detailCatalog().catch(()=>{})
}

export function installDetailNavigation(){
  if(installed) return
  installed = true
  activeEntry = newEntry()
  history.replaceState({...history.state,[entryKey]:activeEntry},"",location.href)
  window.addEventListener("pagehide",cancelDetailNavigation)
  window.addEventListener("popstate",()=>{
    cancelDetailNavigation()
    snapshots.set(activeEntry,snapshot())
    const next = history.state?.[entryKey]
    const view = snapshots.get(next)
    if(!view){
      location.reload()
      return
    }
    activeEntry = next
    show(view)
  })
}

export async function openDetail(url,type){
  installDetailNavigation()
  const token = ++revision
  try{
    const [detail] = await Promise.all([prepareDetail(type,url.searchParams.get("id")),waitPageReady()])
    if(token !== revision) return
    const main = document.createElement("main")
    main.className = "wrap"
    main.innerHTML = detailMain(detail)
    snapshots.set(activeEntry,snapshot())
    const entry = newEntry()
    history.scrollRestoration = "manual"
    history.pushState({[entryKey]:entry},"",url.href)
    activeEntry = entry
    show({main,title:detail.title+" - VOCALOG",active:detail.active,scroll:{x:0,y:0}})
    loadThumbnail(main.querySelector("#content"),detail)
  }catch(error){
    if(token === revision) location.assign(url.href)
  }
}
