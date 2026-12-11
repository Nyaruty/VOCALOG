import { escapeHtml, norm, qs, loadJson, headerHtml } from "./app.js"
import { matchesSearch, searchAliases, link, reportError } from "./catalog.js"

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
  try{
    items = await loadJson("./data/history.json")
    buildYears()
    filter()
  }catch(err){
    reportError(err)
  }
}
main()

yearSel.addEventListener("change", filter)
q.addEventListener("input", filter)
