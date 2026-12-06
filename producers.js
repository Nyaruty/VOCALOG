import { ja, matchesSearch, reading, searchWords, reportError } from "./catalog.js"
import { escapeHtml, norm, qs, loadJson, headerHtml } from "./app.js"

document.getElementById("header").innerHTML = headerHtml("producers")

const q = qs("q")
const list = qs("list")
const count = qs("count")
const sort = qs("sort")

let producers = []
const safe = (v)=> v==null ? "" : String(v)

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
      const target = norm([...searchWords(p),p.summary].map(safe).join(" "))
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
