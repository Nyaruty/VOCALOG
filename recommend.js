import { songCard, reportError } from "./catalog.js"
import { escapeHtml, qs, loadJson, headerHtml } from "./app.js"

document.getElementById("header").innerHTML = headerHtml("recommend")

const weeklyPicksEl = qs("weeklyPicks")
const recTagSel = qs("recTag")
const tagListEl = qs("tagList")
const tagHint = qs("tagHint")

let songs = []
let featureTags = []
let producers = new Map()
let vocals = new Map()

const safe = (v)=> v == null ? "" : String(v)

function card(s){ return songCard(s, producers, vocals) }

function pickCurrentWeek(){
  const weeks = Array.from(new Set(songs.map(s=>s.addedWeek).filter(Boolean)))
  weeks.sort((a,b)=> b.localeCompare(a))
  return weeks[0] || ""
}

function sortByReleasedDesc(items){
  const copy = [...items]
  copy.sort((a,b)=> safe(b.released).localeCompare(safe(a.released)))
  return copy
}

function buildRecTagOptions(){
  const tags = featureTags
  
  recTagSel.innerHTML =
    `<option value="" disabled selected hidden>タグを選択</option>` +
    tags.map(t=>`<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("")

  if(!tags.length){
    tagHint.textContent = "まだ全体おすすめタグがありません"
    tagListEl.innerHTML = ""
    return
  }

  recTagSel.value = tags[0]
  renderTag(tags[0])
}

function renderWeeklyPicks(){
  const wk = pickCurrentWeek()
  const weekSongs = songs.filter(s=> (s.addedWeek||"") === wk)
  const picks = weekSongs.filter(s=>s.recommended && s.isWeeklyPromoted)
  weeklyPicksEl.innerHTML = picks.length ? picks.map(card).join("") : `<p class="muted">まだ選ばれていません</p>`
}

function renderTag(tag){
  if(!tag){
    tagHint.textContent = "タグを選択してください"
    tagListEl.innerHTML = `<p class="muted">上の「タグを選択」からおすすめタグを選んでね</p>`
    return
  }
  const items = songs.filter(s=> s.recommended && (s.recommendTags||[]).includes(tag))
  const sortedItems = sortByReleasedDesc(items)
  
  tagHint.textContent = `「${tag}」おすすめ（${items.length}曲）`
  tagListEl.innerHTML = sortedItems.map(card).join("") || `<p class="muted">このタグの曲がまだありません</p>`
}

async function main(){
  const [sData,pData,vData,config] = await Promise.all([
    loadJson("./data/songs.json"),
    loadJson("./data/producers.json"),
    loadJson("./data/vocals.json"),
    loadJson("./data/config.json")
  ])
  featureTags = config.recommendTags
  songs = sData
  producers = new Map(pData.map(p=>[p.id,p]))
  vocals = new Map(vData.map(v=>[v.id,v]))

  renderWeeklyPicks()
  buildRecTagOptions()
}

main().catch(reportError)
recTagSel.addEventListener("change", ()=> renderTag(recTagSel.value))
