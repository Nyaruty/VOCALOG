import { songCard, reportError } from "./catalog.js"
import { escapeHtml, qs, loadJson, headerHtml, getParam } from "./app.js"

document.getElementById("header").innerHTML = headerHtml("new")

const sub = qs("sub")
const weeklyPicksEl = qs("weeklyPicks")
const weekListEl = qs("weekList")
const weekCountEl = qs("weekCount")
const archiveEl = qs("archive")

let songs = []
let producers = new Map()
let vocals = new Map()

const safe = (v)=> v == null ? "" : String(v)

function card(s){ return songCard(s, producers, vocals) }

function sortByReleasedDesc(items){
  const copy = [...items]
  copy.sort((a,b)=> safe(b.released).localeCompare(safe(a.released)))
  return copy
}

function pickCurrentWeek(){
  const weeks = Array.from(new Set(songs.map(s=>s.addedWeek).filter(Boolean)))
  weeks.sort((a,b)=> b.localeCompare(a))
  return weeks[0] || ""
}

function groupByWeek(){
  const map = new Map()
  for(const s of songs){
    const wk = s.addedWeek || ""
    if(!wk) continue
    if(!map.has(wk)) map.set(wk, [])
    map.get(wk).push(s)
  }
  const weeks = Array.from(map.keys()).sort((a,b)=> b.localeCompare(a))
  return { map, weeks }
}

function renderArchive(weeks, map, selectedWeek){
  if(weeks.length === 0){
    archiveEl.innerHTML = `<div class="muted">まだ新着履歴がありません。</div>`
    return
  }
  archiveEl.innerHTML = weeks.map(wk=>{
    const n = (map.get(wk)||[]).length
    const isActive = wk === selectedWeek
    return `
      <a class="archiveItem ${isActive ? "active" : ""}" href="./new.html?week=${encodeURIComponent(wk)}">
        <div class="archiveTitle">${escapeHtml(wk)}</div>
        <div class="muted">${n}曲</div>
      </a>
    `
  }).join("")
}

function renderWeek(selectedWeek){
  const weekSongs = songs.filter(s=> (s.addedWeek||"") === selectedWeek)
  const picks = weekSongs.filter(s=>s.isNewWeeklyPick)

  sub.textContent = selectedWeek ? `表示中：${selectedWeek}` : ""
  weeklyPicksEl.innerHTML = picks.length ? picks.map(card).join("") : `<p class="muted">まだ選ばれていません</p>`
  weekCountEl.textContent = `${weekSongs.length} 曲`
  weekListEl.innerHTML = sortByReleasedDesc(weekSongs).map(card).join("")
}

async function main(){
  const [sData,pData,vData] = await Promise.all([
    loadJson("./data/songs.json"),
    loadJson("./data/producers.json"),
    loadJson("./data/vocals.json")
  ])
  songs = sData
  producers = new Map(pData.map(p=>[p.id,p]))
  vocals = new Map(vData.map(v=>[v.id,v]))

  const weekParam = getParam("week")
  const currentWeek = pickCurrentWeek()
  const selectedWeek = weekParam || currentWeek

  const { map, weeks } = groupByWeek()
  renderArchive(weeks, map, selectedWeek)

  if(!selectedWeek){
    sub.textContent = "曲データに addedWeek を入れると「今週」が表示されます"
    weeklyPicksEl.innerHTML = ""
    weekListEl.innerHTML = ""
    weekCountEl.textContent = ""
    return
  }
  renderWeek(selectedWeek)
}

main().catch(reportError)
