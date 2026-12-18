import { escapeHtml, norm, loadJson, currentMonth, recommendationMonth } from "./app.js"
import { ja, loadCatalog, searchKey, newest, options, related, romanizeKana, searchAliases, searchWords, songCard, matchesSearch, reading, link } from "./catalog.js"

async function songlist(qs, search){
  async function main() {
    const {songs, producers, vocals, config} = await loadCatalog()
    const controls = ["q","sort","tag","genre","feature"].map(qs)
    const [q,sort,tag,genre,feature] = controls
    options(tag, config.tags)
    options(genre, config.genres)
    options(feature, config.recommendTags)
    let search
    const buildSearch = () => new Map(songs.map(s => [s.id, searchKey([
      s.title,s.titleEn,s.titleKana,romanizeKana(norm(s.titleKana)),s.id,...searchAliases(s),...(s.legacyIds || []),
      ...related(s.producerIds,producers).flatMap(searchWords),
      ...related(s.vocalIds,vocals).flatMap(searchWords)
    ].join(" "))]))
    function render() {
      const word = searchKey(q.value.trim())
      if (word && !search) search = buildSearch()
      const rows = songs.filter(s => (!word || search.get(s.id).includes(word))
        && (!tag.value || s.tags.includes(tag.value))
        && (!genre.value || s.genres.includes(genre.value))
        && (!feature.value || s.recommendTags.includes(feature.value)))
      const comparisons = {new:newest, old:(a,b)=>a.released.localeCompare(b.released)||ja(a.titleKana,b.titleKana),
        kana:(a,b)=>ja(a.titleKana,b.titleKana)||ja(a.title,b.title)}
      rows.sort(comparisons[sort.value] || newest)
      qs("count").textContent = rows.length + " 曲"
      const markup = rows.map(s => songCard(s,producers,vocals)).join("")
      if (qs("list").innerHTML !== markup) qs("list").innerHTML = markup
    }
    for (const control of controls) control.addEventListener(control === q ? "input" : "change",render)
    render()
  }

  await main()
}

async function producers(qs, search){
  const q = qs("q")
  const list = qs("list")
  const count = qs("count")
  const sort = qs("sort")

  let producers = []

  function render(items){
    count.textContent = `${items.length} 人`
    list.innerHTML = items.map(p=>`
      <a class="card cardLink" href="./producer.html?id=${encodeURIComponent(p.id)}">
        <h2 class="title">
          ${escapeHtml(p.name)}
          ${reading(p.name, p.nameKana)}
        </h2>
        ${p.summary ? `<p class="muted">${escapeHtml(p.summary)}</p>` : ""}
      </a>
    `).join("")
  }

  function filter(){
    const word = norm(q.value.trim())
    const items = producers
      .filter(p=>{
        const target = norm(searchWords(p).join(" "))
        return word ? matchesSearch(target,word) : true
      })
      .sort((a,b) => {
        const kana = ja(a.nameKana || a.name,b.nameKana || b.name)
        if (sort.value === "kana") return kana
        if (!a.debuted || !b.debuted) return Number(!a.debuted) - Number(!b.debuted) || kana
        return (sort.value === "new" ? b.debuted.localeCompare(a.debuted) : a.debuted.localeCompare(b.debuted)) || kana
      })

    render(items)
  }

  async function main(){
    producers = await loadJson("./data/producers.json")
    filter()
  }

  await main()
  q.addEventListener("input", filter)

  sort.addEventListener("change",filter)
}

async function vocals(qs, search){
  const q = qs("q")
  const list = qs("list")
  const count = qs("count")

  let vocals = []
  const safe = (v)=> v==null ? "" : String(v)

  function render(items){
    count.textContent = `${items.length} 件`
    list.innerHTML = items.map(v=>`
      <a class="card cardLink" href="./vocal.html?id=${encodeURIComponent(v.id)}">
        <h2 class="title">
          ${escapeHtml(v.name)}
          ${reading(v.name, v.nameKana)}
        </h2>
        <p class="muted">${escapeHtml(v.voiceSystems.join("／"))}</p>
      </a>
    `).join("")
  }

  function filter(){
    const word = norm(q.value.trim())
    const items = vocals
      .filter(v=>{
        const target = norm([...searchWords(v), ...v.voiceSystems].join(" "))
        return word ? matchesSearch(target, word) : true
      })
      .sort((a,b)=> safe(a.nameKana||a.name).localeCompare(safe(b.nameKana||b.name),"ja"))

    render(items)
  }

  async function main(){
    vocals = await loadJson("./data/vocals.json")
    filter()
  }

  await main()
  q.addEventListener("input", filter)
}

async function history(qs, search){
  const yearSel = qs("year")
  const q = qs("q")
  const list = qs("list")
  const count = qs("count")

  let items = []

  function buildYears(){
    const years = Array.from(new Set(items.map(x=>x.date.slice(0,4)))).sort((a,b)=>b.localeCompare(a))
    for(const y of years){
      const opt = document.createElement("option")
      opt.value = y
      opt.textContent = y
      yearSel.appendChild(opt)
    }
  }

  function render(rows){
    count.textContent = `${rows.length} 件`
    list.innerHTML = rows.map(x=>`
      <div class="card">
        <h2 class="title">${escapeHtml(formatYear(x.date))} - ${escapeHtml(x.title)}</h2>
        <p class="muted">${escapeHtml(formatDescription(x))}</p>
        ${(x.links||[]).filter(Boolean).length
          ? `<div class="links">${(x.links||[]).filter(Boolean).map(u=>link(u,"参考")).join(" ")}</div>`
          : ""}
      </div>
    `).join("")
  }

  function dateParts(date){
    return date.split("-").map(Number)
  }

  function formatYear(date){
    const [year] = dateParts(date)
    return `${year}年`
  }

  function formatMonthDay(date){
    const [,month,day] = dateParts(date)
    return `${month}月${day}日`
  }

  function formatDescription(item){
    const description = String(item.summary || "")
      .replace(/^\d{4}年\d{1,2}月(?:\d{1,2}日)?、?/, "")
    return `${formatMonthDay(item.date)}、${description}`
  }

  function filter(){
    const y = yearSel.value
    const word = norm(q.value.trim())

    const rows = items.filter(x=>{
      const hitYear = y ? x.date.startsWith(`${y}-`) : true
      const target = norm(`${x.date} ${formatYear(x.date)} ${formatMonthDay(x.date)} ${x.title} ${x.summary||""}`)
      const hitWord = !word || target.includes(word) ||
        /[a-z0-9ぁ-ゖ]/i.test(word) &&
        [target, x.id, ...searchAliases(x), ...(target.includes("初音みく") ? ["はつねみく"] : []), ...(target.includes("千本桜") ? ["せんぼんざくら"] : []), ...(target.includes("youtube") ? ["ユーチューブ"] : [])].some(value => matchesSearch(value, word))
      return hitYear && hitWord
    }).sort((a,b)=> b.date.localeCompare(a.date) || a.id.localeCompare(b.id))

    render(rows)
  }

  async function main(){
    items = await loadJson("./data/history.json")
    buildYears()
    filter()
  }
  await main()

  yearSel.addEventListener("change", filter)
  q.addEventListener("input", filter)
}

async function newPage(qs, search){
  const getParam = name => new URLSearchParams(search).get(name)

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
      archiveEl.innerHTML = `<div class="muted">まだ新着履歴がありません</div>`
      return
    }
    archiveEl.innerHTML = weeks.map(wk=>{
      const n = (map.get(wk)||[]).length
      const isActive = wk === selectedWeek
      return `
        <a class="archiveItem ${isActive ? "active" : ""}" href="./new.html?month=${encodeURIComponent(wk)}">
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
    weeklyPicksEl.innerHTML = picks.length ? sortByReleasedDesc(picks).map(card).join("") : `<p class="muted">まだ選ばれていません</p>`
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

    const requestedMonth = getParam("month") || getParam("week")?.slice(0,7)
    const selectedWeek = requestedMonth || currentMonth()

    const { map, weeks } = groupByWeek()
    renderArchive(weeks, map, selectedWeek)

    renderWeek(selectedWeek)
  }

  await main()
}

async function recommend(qs, search){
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

  function sortByReleasedDesc(items){
    const copy = [...items]
    copy.sort((a,b)=> safe(b.released).localeCompare(safe(a.released)))
    return copy
  }

  function buildRecTagOptions(){
    const tags = featureTags
    
    recTagSel.innerHTML =
      `<option value="">特徴</option>` +
      tags.map(t=>`<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("")
    recTagSel.value = ""
    renderTag("")
  }

  function renderWeeklyPicks(){
    const month = currentMonth()
    const picks = songs.filter(song=>song.recommended && recommendationMonth(song) === month)
    weeklyPicksEl.innerHTML = picks.length ? sortByReleasedDesc(picks).map(card).join("") : `<p class="muted">まだ選ばれていません</p>`
  }

  function renderTag(tag){
    const items = songs.filter(song => song.recommended && (!tag || song.recommendTags.includes(tag)))
    const sortedItems = sortByReleasedDesc(items)
    
    tagHint.textContent = `${items.length}曲`
    tagListEl.innerHTML = sortedItems.map(card).join("") || `<p class="muted">曲がまだありません</p>`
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

  await main()
  recTagSel.addEventListener("change", ()=> renderTag(recTagSel.value))
}

const renderers = {index:songlist, producers, vocals, history, new: newPage, recommend}
export async function mountPage(page, qs, search = ""){
  if(renderers[page]) await renderers[page](qs, search)
}
