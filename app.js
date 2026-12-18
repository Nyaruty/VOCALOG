export function escapeHtml(str){
  return String(str).replace(/[&<>"']/g, m => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[m]))
}
export function norm(s){ return String(s||"").normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0)-96)) }
export function qs(id){ return document.getElementById(id) }
export function getParam(name){ return new URLSearchParams(location.search).get(name) }

export function normalizeSong(song) {
  return {
    ...song,
    publicationStatus: song.publicationStatus ?? "published",
    producerIds: song.producerIds ?? (song.producerId === undefined ? [] : [song.producerId]),
    vocalIds: song.vocalIds ?? (song.vocalId === undefined ? [] : [song.vocalId])
  }
}

export function currentMonth() {
  return new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Tokyo", year:"numeric", month:"2-digit"}).format(new Date())
}

export function recommendationMonth(song) {
  return song.recommendedAddedDate === true ? song.addedWeek : song.recommendedAddedDate
}

let pageReady = Promise.resolve()
export function setPageReady(promise){ pageReady = Promise.resolve(promise) }
export function waitPageReady(){ return pageReady }

const jsonCache = new Map()
export function loadJson(path) {
  if(typeof window === "undefined") return readJson(path)
  if(!jsonCache.has(path)){
    jsonCache.set(path,readJson(path).catch(error=>{
      jsonCache.delete(path)
      throw error
    }))
  }
  return jsonCache.get(path)
}

async function readJson(path) {
  const key = path.split("/").at(-1).replace(/\.json$/, "")
  const embedded = document.getElementById("data-" + key)
  let data
  if (embedded) data = JSON.parse(embedded.textContent)
  else {
    const response = await fetch(path, {cache: "default", signal: AbortSignal.timeout(8000)})
    if (!response.ok) throw new Error(path + " " + response.status)
    data = await response.json()
  }
  const valid = key === "config"
    ? Array.isArray(data?.genres) && Array.isArray(data?.recommendTags)
    : Array.isArray(data) && data.every(row => typeof row?.id === "string"
        && (row.aliases === undefined || Array.isArray(row.aliases)))
      && (key !== "songs" || data.every(song => typeof song.title === "string" &&
        [normalizeSong(song).producerIds, normalizeSong(song).vocalIds, song.genres, song.recommendTags, song.tags].every(Array.isArray)))
      && (key !== "producers" || data.every(row => typeof row.name === "string"))
      && (key !== "history" || data.every(row => typeof row.date === "string" && typeof row.title === "string"))
      && (key !== "vocals" || data.every(vocal => Array.isArray(vocal?.voiceSystems) && vocal.voiceSystems.length > 0 && vocal.voiceSystems.every(name => typeof name === "string" && name.trim())))
  if (!valid) throw new Error("データ形式が異なります")
  if (key === "songs") return data.map(normalizeSong).filter(song => song.publicationStatus === "published")
  if (["producers", "vocals", "history"].includes(key)) return data.filter(row => row.publicationStatus === "published")
  return data
}

export function headerHtml(active){
  const a = (x)=> x===active ? 'aria-current="page"' : ""
  const dark = document.documentElement?.getAttribute("data-theme") === "dark"
  const themeIcon = dark ? "🩷" : "💜"
  return `
  <header class="header">
    <div class="wrap">
      <div class="headerRow">
        <a class="brand" href="./index.html">
          <h1 class="logo">VOCALOG</h1>
          <span class="sub">ボカログ</span>
        </a>
        <button id="themeToggle" class="btn" aria-label="${dark ? "ライトモードに切り替え" : "ダークモードに切り替え"}">${themeIcon}</button>
      </div>
      <nav class="nav">
        <a ${a("songs")} href="./index.html">曲</a>
        <a ${a("producers")} href="./producers.html">ボカロP</a>
        <a ${a("vocals")} href="./vocals.html">ボカロ</a>
        <a ${a("history")} href="./history.html">歴史</a>
        <a ${a("new")} href="./new.html">新着</a>
        <a ${a("recommend")} href="./recommend.html">おすすめ</a>
        <a ${a("request")} href="./request.html">リクエスト</a>
        <a ${a("contact")} href="./contact.html">お問い合わせ</a>
      </nav>
    </div>
  </header>
  `
}

if(typeof window !== "undefined"){
  const navigation = import("./detail-navigation.js")
  navigation.catch(()=>{})

  function pageTarget(event){
    const anchor = event.target.closest?.("a[href]")
    if(!anchor || anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self")) return
    const url = new URL(anchor.href,location.href)
    if(url.origin !== location.origin || url.hash) return
    const pages = ["index","producers","vocals","history","new","recommend","request","contact","song","producer","vocal"]
    const type = pages.find(name => url.pathname === new URL("./"+name+".html",location.href).pathname)
      || (url.pathname === new URL("./",location.href).pathname ? "index" : undefined)
    if(type) return {url,type}
  }

  const warm = event => {
    const target = pageTarget(event)
    if(target) navigation.then(module=>module.warmPage(target.type)).catch(()=>{})
  }
  document.addEventListener("pointerover",warm)
  document.addEventListener("pointerdown",warm)
  document.addEventListener("focusin",warm)
  document.addEventListener("click",event=>{
    if(event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    const target = pageTarget(event)
    if(!target){
      if(event.target.closest?.("a[href]")) navigation.then(module=>module.cancelDetailNavigation()).catch(()=>{})
      return
    }
    event.preventDefault()
    navigation.then(module=>module.openPage(target.url,target.type)).catch(()=>location.assign(target.url.href))
  })

  if(typeof window.dispatchEvent === "function") window.dispatchEvent(new Event("vocalog:navigation-ready"))

  if(typeof window.requestIdleCallback === "function" || typeof window.setTimeout === "function"){
    const background = () => waitPageReady().then(()=>navigation).then(module=>module.warmAllPages()).catch(()=>{})
    if(typeof window.requestIdleCallback === "function") window.requestIdleCallback(background,{timeout:1500})
    else window.setTimeout(background,300)
  }
}
