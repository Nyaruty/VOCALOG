(()=>{
const modules = {};
modules.app = (()=>{
function escapeHtml(str){
  return String(str).replace(/[&<>"']/g, m => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[m]))
}
function norm(s){ return String(s||"").normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0)-96)) }
function qs(id){ return document.getElementById(id) }
function getParam(name){ return new URLSearchParams(location.search).get(name) }

function normalizeSong(song) {
  return {
    ...song,
    publicationStatus: song.publicationStatus ?? "published",
    producerIds: song.producerIds ?? (song.producerId === undefined ? [] : [song.producerId]),
    vocalIds: song.vocalIds ?? (song.vocalId === undefined ? [] : [song.vocalId])
  }
}

function currentMonth() {
  return new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Tokyo", year:"numeric", month:"2-digit"}).format(new Date())
}

function recommendationMonth(song) {
  return song.recommendedAddedDate === true ? song.addedWeek : song.recommendedAddedDate
}

let fallbackPromise

function fallbackData() {
  if (globalThis.vocalogFallbackData) return Promise.resolve(globalThis.vocalogFallbackData)
  if (!fallbackPromise) {
    fallbackPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script")
      script.src = "./assets/catalog-data.js"
      script.onload = () => resolve(globalThis.vocalogFallbackData)
      script.onerror = () => reject(new Error("同梱データを読み込めません"))
      document.head.append(script)
    }).catch(error => {
      fallbackPromise = undefined
      throw error
    })
  }
  return fallbackPromise
}

async function loadJson(path) {
  const key = path.split("/").at(-1).replace(/\.json$/, "")
  let data = globalThis.vocalogFallbackData?.[key]
  if (data === undefined) {
    try {
      const response = await fetch(path)
      if (!response.ok) throw new Error(path + " " + response.status)
      data = await response.json()
      const valid = key === "config"
        ? Array.isArray(data?.genres) && Array.isArray(data?.recommendTags)
        : Array.isArray(data) && (key !== "songs" || data.every(song => song && typeof song === "object" && typeof song.id === "string"))
          && (key !== "vocals" || data.every(vocal => Array.isArray(vocal?.voiceSystems) && vocal.voiceSystems.length > 0 && vocal.voiceSystems.every(name => typeof name === "string" && name.trim())))
      if (!valid) throw new Error("データ形式が異なります")
    } catch {
      data = (await fallbackData())?.[key]
    }
  }
  if (data === undefined) throw new Error(path + " のデータがありません")
  if (key === "songs") return data.map(normalizeSong).filter(song => song.publicationStatus === "published")
  return data
}

function headerHtml(active){
  const a = (x)=> x===active ? 'aria-current="page"' : ""
  const dark = document.documentElement?.getAttribute("data-theme") === "dark"
  const themeIcon = dark ? "🩷" : "💜"
  return `
  <header class="header">
    <div class="wrap">
      <div class="headerRow">
        <a class="brand" href="./index.html">
          <h1 class="logo">VOCALOG</h1>
          <span class="sub">ボカロを探す辞典</span>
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

return {escapeHtml,norm,qs,getParam,normalizeSong,currentMonth,recommendationMonth,loadJson,headerHtml}
})()

modules.catalog = (()=>{
const { escapeHtml: e, loadJson, norm, qs } = modules.app
const byId = rows => new Map(rows.map(row => [row.id, row]))
const lookup = (rows, id) => rows.find(row => row.id === id || row.legacyIds?.includes(id))
const ja = (a, b) => String(a || "").localeCompare(String(b || ""), "ja")
const newest = (a,b) => (b.released || "").localeCompare(a.released || "") || ja(a.titleKana,b.titleKana)
const related = (ids, map) => ids.map(id => map.get(id)).filter(Boolean)
const names = rows => rows.map(row => row.name).join("・")
const kanaPairs = {
  きゃ:"kya",きゅ:"kyu",きょ:"kyo",ぎゃ:"gya",ぎゅ:"gyu",ぎょ:"gyo",
  しゃ:"sha",しゅ:"shu",しょ:"sho",じゃ:"ja",じゅ:"ju",じょ:"jo",
  ちゃ:"cha",ちゅ:"chu",ちょ:"cho",にゃ:"nya",にゅ:"nyu",にょ:"nyo",
  ひゃ:"hya",ひゅ:"hyu",ひょ:"hyo",びゃ:"bya",びゅ:"byu",びょ:"byo",
  ぴゃ:"pya",ぴゅ:"pyu",ぴょ:"pyo",みゃ:"mya",みゅ:"myu",みょ:"myo",
  りゃ:"rya",りゅ:"ryu",りょ:"ryo",ふぁ:"fa",ふぃ:"fi",ふぇ:"fe",ふぉ:"fo",
  てぃ:"ti",でぃ:"di",うぃ:"wi",うぇ:"we",うぉ:"wo",
  ゔぁ:"va",ゔぃ:"vi",ゔぇ:"ve",ゔぉ:"vo"
}
const kanaSingles = {
  あ:"a",い:"i",う:"u",え:"e",お:"o",か:"ka",き:"ki",く:"ku",け:"ke",こ:"ko",
  が:"ga",ぎ:"gi",ぐ:"gu",げ:"ge",ご:"go",さ:"sa",し:"shi",す:"su",せ:"se",そ:"so",
  ざ:"za",じ:"ji",ず:"zu",ぜ:"ze",ぞ:"zo",た:"ta",ち:"chi",つ:"tsu",て:"te",と:"to",
  だ:"da",ぢ:"ji",づ:"zu",で:"de",ど:"do",な:"na",に:"ni",ぬ:"nu",ね:"ne",の:"no",
  は:"ha",ひ:"hi",ふ:"fu",へ:"he",ほ:"ho",ば:"ba",び:"bi",ぶ:"bu",べ:"be",ぼ:"bo",
  ぱ:"pa",ぴ:"pi",ぷ:"pu",ぺ:"pe",ぽ:"po",ま:"ma",み:"mi",む:"mu",め:"me",も:"mo",
  や:"ya",ゆ:"yu",よ:"yo",ら:"ra",り:"ri",る:"ru",れ:"re",ろ:"ro",わ:"wa",を:"o",
  ん:"n",ゔ:"vu",ぁ:"a",ぃ:"i",ぅ:"u",ぇ:"e",ぉ:"o"
}
const toHiragana = value => String(value || "").replace(/[ァ-ヶ]/g, char =>
  String.fromCharCode(char.charCodeAt(0) - 0x60)
)
function romanizeKana(value) {
  const kana = toHiragana(value)
  let result = ""
  let doubleNext = false
  for (let index = 0; index < kana.length; index += 1) {
    const char = kana[index]
    if (char === "っ") {
      doubleNext = true
      continue
    }
    if (char === "ー") {
      const vowel = result.match(/[aeiou]$/)?.[0]
      if (vowel) result += vowel
      continue
    }
    const pair = kanaPairs[kana.slice(index,index + 2)]
    const syllable = pair || kanaSingles[char] || char
    if (pair) index += 1
    if (doubleNext) {
      result += syllable.startsWith("ch") ? "t" : syllable.match(/^[bcdfghjklmnpqrstvwxyz]/)?.[0] || ""
      doubleNext = false
    }
    result += syllable
  }
  return result
}
const searchAliases = row => (row.aliases || []).flatMap(alias => [
  alias, romanizeKana(norm(alias))
])
const searchWords = row => [
  row.name,row.nameEn,row.nameKana,romanizeKana(row.nameKana),row.id,
  ...searchAliases(row),...(row.legacyIds || [])
]
function searchKey(value) {
  return norm(String(value || "").normalize("NFKD").replace(/\p{M}/gu,""))
    .replace(/[^\p{L}\p{N}]+/gu, "")
    .replace(/(?:c|t)ya/g,"cha").replace(/(?:c|t)yu/g,"chu").replace(/(?:c|t)yo/g,"cho")
    .replace(/sya/g,"sha").replace(/syu/g,"shu").replace(/syo/g,"sho")
    .replace(/(?:j|z)ya/g,"ja").replace(/(?:j|z)yu/g,"ju").replace(/(?:j|z)yo/g,"jo")
    .replace(/si/g,"shi").replace(/ti/g,"chi").replace(/tu/g,"tsu").replace(/hu/g,"fu")
    .replace(/zi/g,"ji").replace(/di/g,"ji").replace(/du/g,"zu").replace(/d?zu/g,"zu").replace(/wo/g,"o")
    .replace(/l/g,"r").replace(/v/g,"b").replace(/n{2,}/g,"n")
    .replace(/aa/g,"a").replace(/ee/g,"e").replace(/ei/g,"e")
    .replace(/ou/g,"o").replace(/oo/g,"o").replace(/uu/g,"u").replace(/ii/g,"i")
}
const matchesSearch = (target, query) => searchKey(target).includes(searchKey(query))
const empty = '<p class="muted">該当するデータはありません。</p>'
const isKanaOnly = value => /^(?:[ぁ-ゖー・･\s]+|[ァ-ヺー・･\s]+)$/.test(String(value || ""))
const reading = (name, nameKana) =>
  nameKana && !isKanaOnly(name)
    ? `<span class="reading">（${e(nameKana)}）</span>`
    : ""

function link(url, label) {
  try {
    const parsed = new URL(url)
    if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password) return ""
    return `<a class="link" target="_blank" rel="noopener" href="${e(parsed.href)}">${e(label)}</a>`
  } catch {
    return ""
  }
}

function options(select, values) {
  for (const value of values) {
    const option = document.createElement("option")
    option.value = option.textContent = value
    select.append(option)
  }
}

async function loadCatalog() {
  const [songs, producerRows, vocalRows, config] = await Promise.all(
    ["songs","producers","vocals","config"].map(name => loadJson(`./data/${name}.json`))
  )
  return {songs, producers: byId(producerRows), vocals: byId(vocalRows), config}
}

function reportError(error) {
  const target = qs("content") || qs("list") || qs("weeklyPicks")
  if (target) target.textContent = "データの読み込みに失敗しました。ページを再読み込みしてください。"
  console.error(error)
}

function songCard(song, producers, vocals) {
  const credits = [names(related(song.producerIds, producers)), names(related(song.vocalIds, vocals))]
  return `<a class="card cardLink" href="./song.html?id=${encodeURIComponent(song.id)}">
    <h2 class="title">${e(song.title)} ${reading(song.title, song.titleKana)}</h2>
    <p class="muted">${e(credits.join("／"))}</p>
    <p class="muted dateLabel">公開：${e(song.released)}</p>
    <p class="muted">${e(song.summary)}</p>
  </a>`
}


return {byId,lookup,ja,newest,related,names,romanizeKana,searchAliases,searchWords,searchKey,matchesSearch,empty,reading,link,options,loadCatalog,reportError,songCard}
})()
const pages = {"songlist":()=>{
const { headerHtml, norm, qs } = modules.app
const { ja, loadCatalog, matchesSearch, newest, options, related, reportError, romanizeKana, searchAliases, searchWords, songCard } = modules.catalog
qs("header").innerHTML = headerHtml("songs")

async function main() {
  const {songs, producers, vocals, config} = await loadCatalog()
  const controls = ["q","sort","tag","genre","feature"].map(qs)
  const [q,sort,tag,genre,feature] = controls
  const dedicatedFilters = new Set([...config.genres, ...config.recommendTags].map(norm))
  const tags = [...new Set(songs.flatMap(s => s.tags))]
  options(tag, tags.filter(value => !dedicatedFilters.has(norm(value))).sort(ja))
  options(genre, config.genres)
  options(feature, config.recommendTags)
  const search = new Map(songs.map(s => [s.id, norm([
    s.title,s.titleEn,s.titleKana,romanizeKana(norm(s.titleKana)),s.id,...searchAliases(s),...(s.legacyIds || []),
    ...related(s.producerIds,producers).flatMap(searchWords),
    ...related(s.vocalIds,vocals).flatMap(searchWords)
  ].join(" "))]))
  function render() {
    const word = norm(q.value.trim())
    const rows = songs.filter(s => matchesSearch(search.get(s.id),word)
      && (!tag.value || s.tags.includes(tag.value))
      && (!genre.value || s.genres.includes(genre.value))
      && (!feature.value || s.recommendTags.includes(feature.value)))
    const comparisons = {new:newest, old:(a,b)=>a.released.localeCompare(b.released)||ja(a.titleKana,b.titleKana),
      kana:(a,b)=>ja(a.titleKana,b.titleKana)||ja(a.title,b.title)}
    rows.sort(comparisons[sort.value] || newest)
    qs("count").textContent = rows.length + " 曲"
    qs("list").innerHTML = rows.map(s => songCard(s,producers,vocals)).join("")
  }
  for (const control of controls) control.addEventListener(control === q ? "input" : "change",render)
  render()
}

main().catch(reportError)

return {}

},
"song":()=>{
const { escapeHtml: e, getParam, headerHtml, qs } = modules.app
const { link, loadCatalog, lookup, reading, related, reportError } = modules.catalog
qs("header").innerHTML = headerHtml("songs")
const content = qs("content")
const labels = {youtube:"YouTube",niconico:"ニコニコ",spotify:"Spotify",appleMusic:"Apple Music",youtubeMusic:"YouTube Music",lyrics:"歌詞"}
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
  content.innerHTML = `
    <div class="songTitleLine"><h2 class="title songTitle"><span class="songTitleText">${e(s.title)}</span>
      ${reading(s.title, s.titleKana)}</h2></div>
    <p class="muted">${creditLinks(related(s.producerIds,producers),"producer")}／${creditLinks(related(s.vocalIds,vocals),"vocal")}</p>
    <p class="muted dateLabel">公開：${e(s.released)}</p>
    <p>${e(s.summary)}</p>
    <div class="links">${links(s.links)}</div>
    <div class="tags">${[...new Set([...s.tags,...s.genres,...s.recommendTags])].map(t=>`<span class="tag">${e(t)}</span>`).join("")}</div>
    <div class="songMedia">${youtube ? `<iframe src="https://www.youtube.com/embed/${youtube}" title="${e(s.title)} — YouTube" loading="lazy"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>` : ""}
    ${niconico ? `<iframe src="https://embed.nicovideo.jp/watch/${niconico}" title="${e(s.title)} — ニコニコ" loading="lazy" allowfullscreen></iframe>` : ""}</div>
    <img class="songFallback" alt="" src="./assets/song-placeholder.svg" hidden>
    `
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

return {}

},
"new":()=>{
const { songCard, reportError } = modules.catalog
const { escapeHtml, qs, loadJson, headerHtml, getParam, currentMonth } = modules.app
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

  const requestedMonth = getParam("month") || getParam("week")?.slice(0,7)
  const selectedWeek = requestedMonth || currentMonth()

  const { map, weeks } = groupByWeek()
  renderArchive(weeks, map, selectedWeek)

  renderWeek(selectedWeek)
}

main().catch(reportError)

return {}

},
"recommend":()=>{
const { songCard, reportError } = modules.catalog
const { escapeHtml, qs, loadJson, headerHtml, currentMonth, recommendationMonth } = modules.app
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
  weeklyPicksEl.innerHTML = picks.length ? picks.map(card).join("") : `<p class="muted">まだ選ばれていません</p>`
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

main().catch(reportError)
recTagSel.addEventListener("change", ()=> renderTag(recTagSel.value))

return {}

},
"history":()=>{
const { escapeHtml, norm, qs, loadJson, headerHtml } = modules.app
const { matchesSearch, searchAliases } = modules.catalog
document.getElementById("header").innerHTML = headerHtml("history")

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
        ? `<div class="links">${(x.links||[]).filter(Boolean).map(u=>`<a class="link" target="_blank" rel="noopener" href="${u}">参考</a>`).join(" ")}</div>`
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
      [target, ...searchAliases(x)].some(value => matchesSearch(value, word))
    return hitYear && hitWord
  }).sort((a,b)=> b.date.localeCompare(a.date) || a.id.localeCompare(b.id))

  render(rows)
}

async function main(){
  try{
    items = await loadJson("./data/history.json")
    buildYears()
    filter()
  }catch(err){
    document.body.innerHTML = `<div style="padding:16px;font-family:sans-serif;">読み込み失敗: ${escapeHtml(err.message)}</div>`
  }
}
main()

yearSel.addEventListener("change", filter)
q.addEventListener("input", filter)

return {}

},
"vocal":()=>{
const { lookup, names, reading, related, byId } = modules.catalog
const { escapeHtml, getParam, loadJson, headerHtml, currentMonth, recommendationMonth } = modules.app
document.getElementById("header").innerHTML = headerHtml("vocals")

const content = document.getElementById("content")
const songsBox = document.getElementById("songs")
const songsNote = document.getElementById("songsNote")
const popularBox = document.getElementById("popularSongs")
const popularNote = document.getElementById("popularNote")

const isThisMonth = song => (song.isNewWeeklyPick && song.addedWeek === currentMonth())
  || (song.recommended && recommendationMonth(song) === currentMonth())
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
      <p class="muted">エンジン：${escapeHtml(v.voiceSystems.join("／"))}</p>
      ${v.voiceProvider ? `<p class="muted">声：${escapeHtml(v.voiceProvider)}</p>` : ""}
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
        const aw = isThisMonth(a) ? 1 : 0
        const bw = isThisMonth(b) ? 1 : 0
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

return {}

},
"vocals":()=>{
const { reading, searchWords, reportError, matchesSearch } = modules.catalog
const { escapeHtml, norm, qs, loadJson, headerHtml } = modules.app
document.getElementById("header").innerHTML = headerHtml("vocals")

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

main().catch(reportError)
q.addEventListener("input", filter)

return {}

},
"producer":()=>{
const { lookup, link, reading } = modules.catalog
const { escapeHtml, getParam, loadJson, headerHtml, currentMonth, recommendationMonth } = modules.app
document.getElementById("header").innerHTML = headerHtml("producers")

const content = document.getElementById("content")
const songsBox = document.getElementById("songs")
const songsNote = document.getElementById("songsNote")
const popularBox = document.getElementById("popularSongs")
const popularNote = document.getElementById("popularNote")

const isThisMonth = song => (song.isNewWeeklyPick && song.addedWeek === currentMonth())
  || (song.recommended && recommendationMonth(song) === currentMonth())

function getVocalText(song, vMap) {
  if (song.vocalIds?.length) {
    return song.vocalIds
      .map(id => vMap.get(id))
      .filter(Boolean)
      .join("／")
  }
  return "不明"
}

function renderSongCard(song, vMap, extraClass = "") {
  return `
    <a class="card cardLink ${extraClass}".trim() href="./song.html?id=${encodeURIComponent(song.id)}">
      <h3 class="title">${escapeHtml(song.title || "無題")}</h3>
      <p class="muted">${escapeHtml(getVocalText(song, vMap))}</p>
      ${song.released ? `<p class="muted dateLabel">公開：${escapeHtml(song.released)}</p>` : ""}
      ${song.summary ? `<p class="muted">${escapeHtml(song.summary)}</p>` : ""}
    </a>
  `
}

async function main() {
  try {
    const [producers, songs, vocals] = await Promise.all([
      loadJson("./data/producers.json"),
      loadJson("./data/songs.json"),
      loadJson("./data/vocals.json"),
    ])

    const id = getParam("id")
    const p = lookup(producers,id)
    if (!p) {
      content.innerHTML = `<p>見つからなかった</p>`
      return
    }

    document.title = `${p.name} - VOCALOG`

    const links = p.links || {}
    const linkHtml = `
      <div class="links">
        ${link(links.official,"公式サイト")} ${link(links.wikipedia,"Wikipedia")}
        ${links.youtube ? `<a class="link" target="_blank" rel="noopener" href="${links.youtube}">YouTube</a>` : ""}
        ${links.niconico ? `<a class="link" target="_blank" rel="noopener" href="${links.niconico}">ニコニコ</a>` : ""}
        ${links.spotify ? `<a class="link" target="_blank" rel="noopener" href="${links.spotify}">Spotify</a>` : ""}
        ${links.appleMusic ? `<a class="link" target="_blank" rel="noopener" href="${links.appleMusic}">Apple Music</a>` : ""}
        ${links.youtubeMusic ? `<a class="link" target="_blank" rel="noopener" href="${links.youtubeMusic}">YouTube Music</a>` : ""}
        ${links.x ? `<a class="link" target="_blank" rel="noopener" href="${links.x}">X</a>` : ""}
      </div>
    `

    content.innerHTML = `
      <h2 class="title">
        ${escapeHtml(p.name)}
        ${reading(p.name, p.nameKana)}
      </h2>
      ${p.debuted ? `<p class="muted">活動開始：${escapeHtml(p.debuted)}</p>` : ""}
      ${p.aliases?.length ? `<p class="muted">別名：${p.aliases.map(escapeHtml).join(" / ")}</p>` : ""}
      ${p.summary ? `<p>${escapeHtml(p.summary)}</p>` : ""}
      ${linkHtml}
    `

    const vMap = new Map(vocals.map(v => [v.id, v.name]))
    const allSongs = songs.filter(s => s.producerIds.includes(p.id))

    const repSongs = allSongs.filter(s => p.featuredSongIds.includes(s.id))
    const repItems = (repSongs.length ? repSongs : allSongs)
      .slice()
      .sort((a, b) => {
        const ao = p.featuredSongIds.indexOf(a.id)
        const bo = p.featuredSongIds.indexOf(b.id)
        if (repSongs.length && ao !== bo) return ao - bo

        const ar = a.released || ""
        const br = b.released || ""
        if (ar !== br) return br.localeCompare(ar)

        return (a.title || "").localeCompare(b.title || "", "ja")
      })

    if (songsNote) {
      songsNote.textContent = repSongs.length
        ? ""
        : "代表曲未設定のため、最新曲を表示中"
    }

    let repExpanded = false

    function renderRepSongs() {
      const visibleSongs = repExpanded
        ? repItems
        : repItems.slice(0, 2)

      songsBox.innerHTML = visibleSongs.length
        ? visibleSongs.map(s => renderSongCard(s, vMap, "repCard")).join("")
        : `<p class="muted">まだ曲データがない</p>`

      if (repItems.length > 2) {
        songsBox.insertAdjacentHTML("beforeend", `
          <button class="moreButton" type="button">
            ${repExpanded ? "閉じる" : "もっと見る"}
          </button>
        `)

        songsBox.querySelector(".moreButton").onclick = () => {
          repExpanded = !repExpanded
          renderRepSongs()
        }
      }
    }

    renderRepSongs()

    const popularSongs = allSongs.filter(s => s.isPopular === true)

    if (popularNote) {
      popularNote.textContent = popularSongs.length
        ? ""
        : "人気曲未設定のため、最新曲を表示中"
    }

    const popItems = (popularSongs.length ? popularSongs : allSongs)
      .slice()
      .sort((a, b) => {
        const aw = isThisMonth(a) ? 1 : 0
        const bw = isThisMonth(b) ? 1 : 0
        if (aw !== bw) return bw - aw

        const ar = a.released || ""
        const br = b.released || ""
        if (ar !== br) return br.localeCompare(ar)

        return (a.title || "").localeCompare(b.title || "", "ja")
      })

    if (popularBox) {
      let popExpanded = false

      function renderPopularSongs() {
        const visibleSongs = popExpanded
          ? popItems
          : popItems.slice(0, 2)

        popularBox.innerHTML = visibleSongs.length
          ? visibleSongs.map(s => renderSongCard(s, vMap, "popularCard")).join("")
          : `<p class="muted">まだ曲データがない</p>`

        if (popItems.length > 2) {
          popularBox.insertAdjacentHTML("beforeend", `
            <button class="moreButton" type="button">
              ${popExpanded ? "閉じる" : "もっと見る"}
            </button>
          `)

          popularBox.querySelector(".moreButton").onclick = () => {
            popExpanded = !popExpanded
            renderPopularSongs()
          }
        }
      }

      renderPopularSongs()
    }
  } catch (err) {
    content.innerHTML = `<p>読み込み失敗: ${escapeHtml(err.message)}</p>`
  }
}

main()

return {}

},
"producers":()=>{
const { ja, matchesSearch, reading, searchWords, reportError } = modules.catalog
const { escapeHtml, norm, qs, loadJson, headerHtml } = modules.app
document.getElementById("header").innerHTML = headerHtml("producers")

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

main().catch(reportError)
q.addEventListener("input", filter)

sort.addEventListener("change",filter)

return {}

},
"request":()=>{
const { headerHtml, qs } = modules.app
qs("header").innerHTML = headerHtml("request")

return {}

},
"contact":()=>{
const { qs, headerHtml } = modules.app
qs("header").innerHTML = headerHtml("contact")

return {}

}};
pages[document.currentScript.dataset.page]();
})();
