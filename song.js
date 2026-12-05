import { escapeHtml as e, getParam, headerHtml, qs } from "./app.js"
import { link, loadCatalog, lookup, related, renderSources, reportError } from "./catalog.js"

qs("header").innerHTML = headerHtml("songs")
const content = qs("content")
const labels = {youtube:"YouTube",niconico:"ニコニコ",spotify:"Spotify",appleMusic:"Apple Music",youtubeMusic:"YouTube Music",lyrics:"公式歌詞"}
const links = row => Object.entries(labels).map(([key,label]) => link(row[key],label)).join("")
const creditLinks = (rows,type) => rows.map(row =>
  `<a class="link" href="./${type}.html?id=${encodeURIComponent(row.id)}">${e(row.name)}</a>`).join("・")

function videoId(url, platform) {
  if (!url) return null
  const parsed = new URL(url)
  if (platform === "youtube") {
    const id = parsed.searchParams.get("v")
    return parsed.hostname === "www.youtube.com" && /^[\w-]{11}$/.test(id || "") ? id : null
  }
  const id = parsed.pathname.match(/^\/watch\/(sm\d+)$/)?.[1]
  return parsed.hostname === "www.nicovideo.jp" ? id : null
}

async function main() {
  const {songs,producers,vocals} = await loadCatalog()
  const s = lookup(songs,getParam("id"))
  if (!s) {
    content.textContent = "曲が見つかりませんでした。"
    return
  }
  document.title = s.title + " - VOCALOG"
  const youtube = videoId(s.links.youtube,"youtube")
  const niconico = videoId(s.links.niconico,"niconico")
  const duration = s.duration === null ? "" : ` · ${Math.floor(s.duration/60)}:${String(s.duration%60).padStart(2,"0")}`
  content.innerHTML = `
    <div class="songTitleLine"><h2 class="title songTitle"><span class="songTitleText">${e(s.title)}</span>
      <span class="reading">(${e(s.titleKana)})</span></h2></div>
    <p class="muted">${creditLinks(related(s.producerIds,producers),"producer")} /
      ${creditLinks(related(s.vocalIds,vocals),"vocal")}</p>
    <p class="muted dateLabel">初回公開：${e(s.released)}${duration}</p>
    <p>${e(s.summary)}</p>
    <div class="links">${links(s.links)}</div>
    <div class="tags">${[...new Set([...s.tags,...s.genres,...s.recommendTags])].map(t=>`<span class="tag">${e(t)}</span>`).join("")}</div>
    <div class="songMedia">${youtube ? `<iframe src="https://www.youtube.com/embed/${youtube}" title="${e(s.title)} — YouTube" loading="lazy"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>` : ""}
    ${niconico ? `<iframe src="https://embed.nicovideo.jp/watch/${niconico}" title="${e(s.title)} — ニコニコ" loading="lazy" allowfullscreen></iframe>` : ""}</div>
    <img class="songFallback" alt="" src="./assets/song-placeholder.svg" hidden>
    ${s.versions.length ? `<section><h3>別バージョン</h3>${s.versions.map(v=>`<p>${e(v.title)} ${e(v.released || "")} ${links(v.links)}</p>`).join("")}</section>` : ""}
    ${renderSources(s)}`
  const fallback = content.querySelector(".songFallback")
  fallback.hidden = Boolean(youtube || niconico) && !s.thumbnailUrl
  if (s.thumbnailUrl) {
    const preview = new Image()
    preview.alt = s.title + " の公式動画サムネイル"
    preview.className = fallback.className
    preview.addEventListener("load", () => fallback.replaceWith(preview), {once:true})
    preview.src = s.thumbnailUrl
  }
}

main().catch(reportError)
