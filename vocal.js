import { lookup, names, reading, related, byId } from "./catalog.js"
import { escapeHtml, getParam, loadJson, headerHtml } from "./app.js"

document.getElementById("header").innerHTML = headerHtml("vocals")

const content = document.getElementById("content")
const songsBox = document.getElementById("songs")
const songsNote = document.getElementById("songsNote")
const popularBox = document.getElementById("popularSongs")
const popularNote = document.getElementById("popularNote")

const isThisWeek = (s)=> (s?.isNewWeeklyPick === true) || (s?.isWeeklyPromoted === true)
const safe = (v)=> v == null ? "" : String(v)

async function main(){
  try{
    const [vocals, songs, producers] = await Promise.all([
      loadJson("./data/vocals.json"),
      loadJson("./data/songs.json"),
      loadJson("./data/producers.json"),
    ])

    const id = getParam("id")
    const v = lookup(vocals,id)
    if(!v){ content.innerHTML = `<p>見つからなかった</p>`; return }

    document.title = `${v.name} - VOCALOG`

    const singing = v.voiceSystems.filter(system => system.type === "song" || system.type === "both")
    const talking = v.voiceSystems.filter(system => system.type === "talk" || system.type === "both")
    const links = v.links || {}
    const linkHtml = `
      <div class="links">
        ${links.official ? `<a class="link" target="_blank" rel="noopener" href="${links.official}">公式</a>` : ""}
        ${links.wikipedia ? `<a class="link" target="_blank" rel="noopener" href="${links.wikipedia}">Wikipedia</a>` : ""}
      </div>
    `

    content.innerHTML = `
      <h2 class="title">
        ${escapeHtml(v.name)}
        ${reading(v.name, v.nameKana)}
      </h2>
      ${singing.length ? `<p class="muted">歌声合成：${escapeHtml(singing.map(system => system.name).join(" / "))}</p>` : ""}
      ${talking.length ? `<p class="muted">読み上げ：${escapeHtml(talking.map(system => system.name).join(" / "))}</p>` : ""}
      ${v.voiceProvider ? `<p class="muted">声の提供：${escapeHtml(v.voiceProvider)}</p>` : ""}
      ${v.released ? `<p class="muted">発売：${escapeHtml(v.released)}</p>` : ""}
      ${v.developer ? `<p class="muted">開発：${escapeHtml(v.developer)}</p>` : ""}
      ${v.summary ? `<p>${escapeHtml(v.summary)}</p>` : ""}
      ${linkHtml}
    `

    const pMap = byId(producers)

    const allSongs = songs.filter(s=>s.vocalIds.includes(v.id))

    const repSongs = allSongs.filter(s=>s.isRepresentative === true)
    const repItems = (repSongs.length ? repSongs : allSongs)
      .sort((a,b)=> safe(b.released).localeCompare(safe(a.released)) || safe(a.title).localeCompare(safe(b.title),"ja"))

    if(songsNote){
      songsNote.textContent = repSongs.length
        ? ""
        : "代表曲未設定のため、最新曲を表示中"
    }

    let repExpanded = false

    function renderRepSongs(){
      const visibleSongs = repExpanded ? repItems : repItems.slice(0, 2)

      songsBox.innerHTML = visibleSongs.map(s=>`
        <a class="card cardLink repCard" href="./song.html?id=${encodeURIComponent(s.id)}">
          <h3 class="title">
            ${escapeHtml(s.title)}
          </h3>
          <p class="muted">${escapeHtml(names(related(s.producerIds,pMap)) || "不明")}</p>
          ${s.released ? `<p class="muted dateLabel">公開：${escapeHtml(s.released)}</p>` : ""}
          ${s.summary ? `<p class="muted">${escapeHtml(s.summary)}</p>` : ""}
        </a>
      `).join("") || `<p class="muted">まだ曲データがない</p>`

      if(repItems.length > 2){
        songsBox.insertAdjacentHTML("beforeend", `
          <button class="moreButton" type="button">
            ${repExpanded ? "閉じる" : "もっと見る"}
          </button>
        `)

        songsBox.querySelector(".moreButton").onclick = ()=>{
          repExpanded = !repExpanded
          renderRepSongs()
        }
      }
    }

    renderRepSongs()

    const popularSongs = allSongs.filter(s => s.isPopular === true)
    const hasPopular = popularSongs.length > 0

    if(popularNote){
      popularNote.textContent = hasPopular
        ? ""
        : "人気曲未設定のため、最新曲を表示中"
    }

    const popItems = (hasPopular ? popularSongs : allSongs)
      .slice()
      .sort((a,b)=>{
        const aw = isThisWeek(a) ? 1 : 0
        const bw = isThisWeek(b) ? 1 : 0
        if(aw !== bw) return bw - aw

        return safe(b.released).localeCompare(safe(a.released)) || safe(a.title).localeCompare(safe(b.title),"ja")
      })

    if(popularBox){
      let popExpanded = false

      function renderPopularSongs(){
        const visibleSongs = popExpanded ? popItems : popItems.slice(0, 2)

        popularBox.innerHTML = visibleSongs.map(s=>`
          <a class="card cardLink popularCard" href="./song.html?id=${encodeURIComponent(s.id)}">
            <h3 class="title">
              ${escapeHtml(s.title)}
            </h3>
            <p class="muted">${escapeHtml(names(related(s.producerIds,pMap)) || "不明")}</p>
            ${s.released ? `<p class="muted dateLabel">公開：${escapeHtml(s.released)}</p>` : ""}
            ${s.summary ? `<p class="muted">${escapeHtml(s.summary)}</p>` : ""}
          </a>
        `).join("") || `<p class="muted">まだ曲データがない</p>`

        if(popItems.length > 2){
          popularBox.insertAdjacentHTML("beforeend", `
            <button class="moreButton" type="button">
              ${popExpanded ? "閉じる" : "もっと見る"}
            </button>
          `)

          popularBox.querySelector(".moreButton").onclick = ()=>{
            popExpanded = !popExpanded
            renderPopularSongs()
          }
        }
      }

      renderPopularSongs()
    }
  }catch(err){
    content.innerHTML = `<p>読み込み失敗: ${escapeHtml(err.message)}</p>`
  }
}
main()
