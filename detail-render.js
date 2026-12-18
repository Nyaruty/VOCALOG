import { escapeHtml as e, qs, getParam, headerHtml } from "./app.js"
import { link, loadCatalog, lookup, names, reading, related, reportError } from "./catalog.js"
import { niconicoThumbnails } from "./niconico-thumbnails.js"

const routes = {
  song:{active:"songs",back:"index.html",label:"曲",missing:"曲が見つかりませんでした"},
  producer:{active:"producers",back:"producers.html",label:"ボカロP",missing:"見つからなかった"},
  vocal:{active:"vocals",back:"vocals.html",label:"ボカロ",missing:"見つからなかった"}
}
const labels = {youtube:"YouTube",niconico:"ニコニコ",spotify:"Spotify",appleMusic:"Apple Music",youtubeMusic:"YouTube Music",lyrics:"歌詞"}
const links = row => Object.entries(labels).map(([key,label]) => link(row[key],label)).join("")
const creditLinks = (rows,type) => rows.map(row =>
  `<a class="link" href="./${type}.html?id=${encodeURIComponent(row.id)}">${e(row.name)}</a>`).join("・")

function videoId(url, platform) {
  if (!URL.canParse(url)) return null
  const parsed = new URL(url)
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null
  if (platform === "youtube") {
    const id = parsed.searchParams.get("v")
    return parsed.hostname === "www.youtube.com" && /^[\w-]{11}$/.test(id || "") ? id : null
  }
  const id = parsed.pathname.match(/^\/watch\/(sm\d+)$/)?.[1]
  return parsed.hostname === "www.nicovideo.jp" ? id : null
}

function nativeNiconico(id,title){
  return `<iframe src="https://embed.nicovideo.jp/watch/${id}" title="${e(title)} — ニコニコ" loading="eager" allowfullscreen></iframe>`
}

function videoPreview(platform,id,title,thumbnail){
  const isYoutube = platform === "youtube"
  const brand = isYoutube ? "YouTube" : "ニコニコ"
  const iframe = isYoutube
    ? `<iframe src="https://www.youtube.com/embed/${id}?autoplay=1&amp;playsinline=1" title="${e(title)} — YouTube" loading="eager"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`
    : nativeNiconico(id,title)
  return `<div class="videoPreview" data-platform="${platform}">
      <button class="videoPreviewButton" type="button" aria-label="${e(title)}を${brand}で再生">
        <img class="videoPreviewImage" src="${e(thumbnail)}" alt="" loading="eager" decoding="async" fetchpriority="high">
        <span class="videoPreviewPlay" aria-hidden="true"></span>
        <span class="videoPreviewBrand" aria-hidden="true">${brand}</span>
        <span class="videoPreviewStatus" role="status" hidden>読み込み中…</span>
      </button>
      <template class="videoPreviewTemplate">${iframe}</template>
    </div>`
}

const videoControls = new WeakMap()
const playerConnections = new Set()
function warmVideoPlayer(platform){
  const origin = platform === "youtube" ? "https://www.youtube.com" : "https://embed.nicovideo.jp"
  if(playerConnections.has(origin)) return
  const element = document.createElement("link")
  element.rel = "preconnect"
  element.href = origin
  document.head.append(element)
  playerConnections.add(origin)
}

let nextNiconicoPlayer = 0
function enableNiconicoAutoplay(frame){
  const origin = "https://embed.nicovideo.jp"
  const playerId = "vocalog-"+(++nextNiconicoPlayer)
  const url = new URL(frame.src)
  url.searchParams.set("jsapi","1")
  url.searchParams.set("playerId",playerId)
  frame.src = url.href
  frame.allow = "autoplay; encrypted-media; fullscreen"

  let done = false, fallback, deadline
  const cleanup = ()=>{
    done = true
    clearTimeout(fallback)
    clearTimeout(deadline)
    window.removeEventListener("message",onMessage)
    frame.removeEventListener("load",onLoad)
  }
  const play = ()=>{
    if(done) return
    const target = frame.contentWindow
    cleanup()
    target?.postMessage({eventName:"play",sourceConnectorType:1,playerId},origin)
  }
  const onMessage = event=>{
    if(event.origin !== origin || event.source !== frame.contentWindow) return
    if(event.data?.eventName === "loadComplete" && String(event.data.playerId) === playerId) play()
  }
  const onLoad = ()=>{
    if(!done) fallback = setTimeout(play,1000)
  }
  window.addEventListener("message",onMessage)
  frame.addEventListener("load",onLoad,{once:true})
  deadline = setTimeout(cleanup,15000)
  return cleanup
}

function setupVideoPreviews(content){
  for(const host of content?.querySelectorAll?.(".videoPreview") || []){
    if(videoControls.has(host)) continue
    const button = host.querySelector(".videoPreviewButton")
    const image = host.querySelector(".videoPreviewImage")
    const status = host.querySelector(".videoPreviewStatus")
    const template = host.querySelector(".videoPreviewTemplate")
    if(!button || !image || !status || !template?.content) continue

    image.addEventListener("error",()=>{
      image.src = "./assets/song-placeholder.svg"
    },{once:true})

    const warm = ()=>warmVideoPlayer(host.dataset.platform)
    let frame, timeout, cancelAutoplay
    const reset = ()=>{
      clearTimeout(timeout)
      cancelAutoplay?.()
      cancelAutoplay = undefined
      frame?.remove()
      frame = undefined
      button.disabled = false
      button.hidden = false
      button.removeAttribute("aria-busy")
      status.hidden = true
    }
    videoControls.set(host,reset)
    button.addEventListener("pointerenter",warm,{once:true})
    button.addEventListener("focus",warm,{once:true})
    button.addEventListener("click",event=>{
      if(frame) return
      warm()
      const next = template.content.firstElementChild.cloneNode(true)
      frame = next
      if(host.dataset.platform === "niconico") cancelAutoplay = enableNiconicoAutoplay(next)
      button.disabled = true
      button.setAttribute("aria-busy","true")
      status.hidden = false
      const reveal = ()=>{
        if(frame !== next) return
        clearTimeout(timeout)
        status.hidden = true
        button.hidden = true
        button.removeAttribute("aria-busy")
        if(event.detail === 0) next.focus({preventScroll:true})
      }
      next.addEventListener("load",reveal,{once:true})
      timeout = setTimeout(reveal,10000)
      host.append(next)
    })
  }
}

export function resetVideoPreviews(main){
  for(const host of main?.querySelectorAll?.(".videoPreview") || []) videoControls.get(host)?.()
}

function songDetail(s,{producers,vocals}) {
  const youtube = videoId(s.links.youtube,"youtube")
  const niconico = videoId(s.links.niconico,"niconico")
  const hideFallback = Boolean(youtube || niconico) && !s.thumbnailUrl
  return {
    title:s.title,
    thumbnail:s.thumbnailUrl,
    content:`
    <div class="songTitleLine"><h2 class="title songTitle"><span class="songTitleText">${e(s.title)}</span>
      ${reading(s.title, s.titleKana)}</h2></div>
    <p class="muted">${creditLinks(related(s.producerIds,producers),"producer")}／${creditLinks(related(s.vocalIds,vocals),"vocal")}</p>
    <p class="muted dateLabel">公開：${e(s.released)}</p>
    <p>${e(s.summary)}</p>
    <div class="links">${links(s.links)}</div>
    <div class="tags">${[...new Set([...s.tags,...s.genres,...s.recommendTags])].map(t=>`<span class="tag">${e(t)}</span>`).join("")}</div>
    <div class="songMedia">${youtube ? videoPreview("youtube",youtube,s.title,"https://i.ytimg.com/vi/"+youtube+"/hqdefault.jpg") : ""}
    ${niconico ? (niconicoThumbnails[niconico] ? videoPreview("niconico",niconico,s.title,niconicoThumbnails[niconico]) : nativeNiconico(niconico,s.title)) : ""}</div>
    <img class="songFallback" alt="" src="./assets/song-placeholder.svg"${hideFallback ? " hidden" : ""}>
    `
  }
}

function representativeSongs(allSongs,credits) {
  const reps = allSongs.filter(s => s.isRepresentative === true)
  const items = (reps.length ? reps : allSongs).slice().sort((a,b) =>
    (b.released || "").localeCompare(a.released || "") || (a.title || "").localeCompare(b.title || "", "ja"))
  return {
    note:reps.length ? "" : "未設定のため、最新曲を表示中",
    songs:items.map(s=>`
      <a class="card cardLink repCard" href="./song.html?id=${encodeURIComponent(s.id)}">
        <h3 class="title">${e(s.title || "無題")}</h3>
        <p class="muted">${e(credits(s))}</p>
        ${s.released ? `<p class="muted dateLabel">公開：${e(s.released)}</p>` : ""}
        ${s.summary ? `<p class="muted">${e(s.summary)}</p>` : ""}
      </a>
    `).join("") || '<p class="muted">まだ曲データがない</p>'
  }
}

function producerDetail(p,{songs,vocals}) {
  const urls = p.links || {}
  return {
    title:p.name,
    content:`
      <h2 class="title">
        ${e(p.name)}
        ${reading(p.name, p.nameKana)}
      </h2>
      ${p.aliases?.length ? `<p class="muted">別名：${p.aliases.map(e).join("／")}</p>` : ""}
      ${p.debuted ? `<p class="muted">活動開始：${e(p.debuted)}</p>` : ""}
      ${p.summary ? `<p>${e(p.summary)}</p>` : ""}
      <div class="links">
        ${link(urls.youtube,"YouTube")}
        ${link(urls.niconico,"ニコニコ")}
        ${link(urls.spotify,"Spotify")}
        ${link(urls.appleMusic,"Apple Music")}
        ${link(urls.youtubeMusic,"YouTube Music")}
        ${link(urls.x,"X")}
      </div>
    `,
    ...representativeSongs(songs.filter(s=>s.producerIds.includes(p.id)),s=>
      s.vocalIds?.length ? related(s.vocalIds,vocals).map(v=>v.name).join("／") : "不明")
  }
}

function vocalDetail(v,{songs,producers}) {
  const urls = v.links || {}
  return {
    title:v.name,
    content:`
      <h2 class="title">
        ${e(v.name)}
        ${reading(v.name, v.nameKana)}
      </h2>
      <p class="muted">エンジン：${e(v.voiceSystems.join("／"))}</p>
      ${v.voiceProvider ? `<p class="muted">声：${e(v.voiceProvider)}</p>` : ""}
      ${v.released ? `<p class="muted">発売：${e(v.released)}</p>` : ""}
      ${v.developer ? `<p class="muted">開発：${e(v.developer)}</p>` : ""}
      ${v.summary ? `<p>${e(v.summary)}</p>` : ""}
      <div class="links">
        ${link(urls.official,"公式")}
        ${link(urls.wikipedia,"Wikipedia")}
      </div>
    `,
    ...representativeSongs(songs.filter(s=>s.vocalIds.includes(v.id)),s=>
      names(related(s.producerIds,producers)) || "不明")
  }
}

let catalogPromise
export function detailCatalog(){
  if(typeof window === "undefined") return loadCatalog(false)
  if(!catalogPromise) catalogPromise = loadCatalog(false).catch(error=>{
    catalogPromise = undefined
    throw error
  })
  return catalogPromise
}

export async function prepareDetail(type,id){
  const route = routes[type]
  const catalog = await detailCatalog()
  const rows = type === "song" ? catalog.songs : [...catalog[type === "producer" ? "producers" : "vocals"].values()]
  const row = lookup(rows,id)
  if(!row) return {...route,title:route.label,missing:route.missing}
  const detail = type === "song" ? songDetail(row,catalog) : type === "producer" ? producerDetail(row,catalog) : vocalDetail(row,catalog)
  return {...route,...detail,missing:""}
}

export function loadThumbnail(content,detail){
  if(typeof window !== "undefined" && content?.querySelectorAll) setupVideoPreviews(content)
  if(!detail.thumbnail || !content) return
  const fallback = content.querySelector(".songFallback")
  if(!fallback) return
  const preview = new Image()
  preview.alt = detail.title + " の公式動画サムネイル"
  preview.className = fallback.className
  preview.addEventListener("load",()=>fallback.replaceWith(preview),{once:true})
  preview.src = detail.thumbnail
}

export function detailMain(detail){
  return `
    <a class="link" href="./${detail.back}">← ${detail.label}一覧へ</a>
    <div id="content" class="card">${detail.missing ? e(detail.missing) : detail.content}</div>
    ${detail.label !== "曲" && !detail.missing ? `
    <div class="card">
      <h2 class="title">代表曲</h2>
      <p id="songsNote" class="muted">${e(detail.note)}</p>
      <div id="songs" class="grid">${detail.songs}</div>
    </div>` : ""}
  `
}

export async function renderInitialDetail(type){
  const route = routes[type]
  qs("header").innerHTML = headerHtml(route.active)
  try{
    const detail = await prepareDetail(type,getParam("id"))
    const content = qs("content")
    if(detail.missing){
      content.textContent = detail.missing
      if(typeof window !== "undefined") qs("songs")?.parentElement?.remove()
      return
    }
    document.title = detail.title + " - VOCALOG"
    content.innerHTML = detail.content
    if(type !== "song"){
      qs("songsNote").textContent = detail.note
      qs("songs").innerHTML = detail.songs
    }else{
      loadThumbnail(content,detail)
    }
  }catch(error){ reportError(error) }
}
