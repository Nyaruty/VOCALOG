import { escapeHtml as e, qs, getParam, headerHtml } from "./app.js"
import { link, loadCatalog, lookup, names, reading, related, reportError } from "./catalog.js"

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

function nativePlayer(platform,id,title){
  return platform === "youtube"
    ? `<iframe src="https://www.youtube.com/embed/${id}?autoplay=0&amp;playsinline=1" title="${e(title)} — YouTube" loading="eager" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`
    : `<iframe src="https://embed.nicovideo.jp/watch/${id}" title="${e(title)} — ニコニコ" loading="eager" allowfullscreen></iframe>`
}

const playerConnections = new Set()
export function warmVideoPlayers(){
  if(!document.head?.append) return
  for(const origin of ["https://www.youtube.com","https://embed.nicovideo.jp"]){
    if(playerConnections.has(origin)) continue
    if(!document.head.querySelector?.(`link[rel="preconnect"][href="${origin}"]`)){
      const element = document.createElement("link")
      element.rel = "preconnect"
      element.href = origin
      document.head.append(element)
    }
    playerConnections.add(origin)
  }
}

const pausedPlayerSources = new WeakMap()
export function resetVideoPreviews(main){
  for(const frame of main?.querySelectorAll?.(".songMedia iframe") || []){
    const source = frame.getAttribute("src")
    if(!source) continue
    pausedPlayerSources.set(frame,source)
    frame.removeAttribute("src")
  }
}

export function resumeVideoPreviews(main){
  for(const frame of main?.querySelectorAll?.(".songMedia iframe") || []){
    const source = pausedPlayerSources.get(frame)
    if(!source) continue
    frame.setAttribute("src",source)
    pausedPlayerSources.delete(frame)
  }
}

function songDetail(s,{producers,vocals}) {
  const youtube = videoId(s.links.youtube,"youtube")
  const niconico = videoId(s.links.niconico,"niconico")
  const hasPlayer = Boolean(youtube || niconico)
  return {
    title:s.title,
    thumbnail:hasPlayer ? undefined : s.thumbnailUrl,
    content:`
    <div class="songTitleLine"><h2 class="title songTitle"><span class="songTitleText">${e(s.title)}</span>
      ${reading(s.title, s.titleKana)}</h2></div>
    <p class="muted">${creditLinks(related(s.producerIds,producers),"producer")}／${creditLinks(related(s.vocalIds,vocals),"vocal")}</p>
    <p class="muted dateLabel">公開：${e(s.released)}</p>
    <p>${e(s.summary)}</p>
    <div class="links">${links(s.links)}</div>
    <div class="tags">${[...new Set([...s.tags,...s.genres,...s.recommendTags])].map(t=>`<span class="tag">${e(t)}</span>`).join("")}</div>
    <div class="songMedia">${youtube ? nativePlayer("youtube",youtube,s.title) : ""}
    ${niconico ? nativePlayer("niconico",niconico,s.title) : ""}</div>
    ${hasPlayer ? "" : '<img class="songFallback" alt="" src="./assets/song-placeholder.svg">'}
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
  if(type === "song") warmVideoPlayers()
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
