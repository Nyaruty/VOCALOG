import { headerHtml, waitPageReady, loadJson } from "./app.js"
import { prepareDetail, detailCatalog, detailMain, loadThumbnail, resetVideoPreviews, resumeVideoPreviews, warmVideoPlayers } from "./detail-render.js"
import { mountPage } from "./page-renderers.js"
import { pageTemplates } from "./page-templates.js"

const entryKey = "vocalogDetailEntry"
const snapshots = new Map()
const session = Math.random().toString(36).slice(2)
const detailTypes = new Set(["song","producer","vocal"])
const dataKeys = {
  index:["songs","producers","vocals","config"],
  producers:["producers"],vocals:["vocals"],history:["history"],
  new:["songs","producers","vocals"],recommend:["songs","producers","vocals","config"],
  request:[],contact:[]
}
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

function makeMain(markup){
  const main = document.createElement("main")
  main.className = "wrap"
  main.innerHTML = markup
  return main
}

function metaElement(tag,attrs){
  const node = document.createElement(tag)
  for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,value)
  return node
}

function clearError(){
  document.getElementById("navigationError")?.remove()
}

function reportNavigationError(){
  clearError()
  const message = document.createElement("p")
  message.id = "navigationError"
  message.className = "card"
  message.setAttribute("role","alert")
  message.textContent = "ページを読み込めませんでした。もう一度お試しください"
  document.querySelector("main").prepend(message)
}

function show(view){
  clearError()
  const main = document.querySelector("main")
  if(main !== view.main){
    resetVideoPreviews(main)
    main.replaceWith(view.main)
  }
  document.getElementById("header").innerHTML = headerHtml(view.active)
  document.title = view.title
  document.head.querySelector('meta[name="description"]')?.remove()
  document.head.querySelector('link[rel="canonical"]')?.remove()
  if(view.description) document.head.append(view.description)
  if(view.canonical) document.head.append(view.canonical)
  window.scrollTo(view.scroll.x,view.scroll.y)
  resumeVideoPreviews(view.main)
}

export function cancelDetailNavigation(){ revision++ }

export function warmDetailNavigation(){
  detailCatalog().catch(()=>{})
}

export function warmPage(type){
  if(type === "song") warmVideoPlayers()
  if(detailTypes.has(type)) return warmDetailNavigation()
  for(const key of dataKeys[type] || []) loadJson("./data/"+key+".json").catch(()=>{})
}

export function warmAllPages(){
  for(const key of ["songs","producers","vocals","config","history"]) loadJson("./data/"+key+".json").catch(()=>{})
}

export function installDetailNavigation(){
  if(installed) return
  installed = true
  activeEntry = newEntry()
  history.replaceState({...history.state,[entryKey]:activeEntry},"",location.href)
  history.scrollRestoration = "manual"
  window.addEventListener("pagehide",()=>{
    cancelDetailNavigation()
    resetVideoPreviews(document.querySelector("main"))
  })
  window.addEventListener("pageshow",event=>{
    if(event.persisted) resumeVideoPreviews(document.querySelector("main"))
  })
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

async function preparePage(url,type){
  if(detailTypes.has(type)){
    const detail = await prepareDetail(type,url.searchParams.get("id"))
    return {main:makeMain(detailMain(detail)),title:detail.title+" - VOCALOG",active:detail.active,detail}
  }
  const template = pageTemplates[type]
  if(!template) throw new Error("Unknown page: "+type)
  const main = makeMain(template.main)
  await mountPage(type,id=>main.querySelector("#"+id),url.search)
  return {
    main,title:template.title,active:template.active,
    description:template.description ? metaElement("meta",{name:"description",content:template.description}) : undefined,
    canonical:template.canonical ? metaElement("link",{rel:"canonical",href:template.canonical}) : undefined
  }
}

export async function openPage(url,type){
  if(type === "song") warmVideoPlayers()
  installDetailNavigation()
  const token = ++revision
  clearError()
  try{
    // The existing page remains attached until both renderers have completed.
    const [view] = await Promise.all([preparePage(url,type),waitPageReady()])
    if(token !== revision) return
    snapshots.set(activeEntry,snapshot())
    const entry = newEntry()
    history.pushState({[entryKey]:entry},"",url.href)
    activeEntry = entry
    show({...view,scroll:{x:0,y:0}})
    if(view.detail) loadThumbnail(view.main.querySelector("#content"),view.detail)
  }catch(error){
    if(token === revision) reportNavigationError()
  }
}

export const openDetail = openPage
