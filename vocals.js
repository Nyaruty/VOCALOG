import { reading, systems, searchWords, reportError, matchesSearch } from "./catalog.js"
import { escapeHtml, norm, qs, loadJson, headerHtml } from "./app.js"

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
      <p class="muted">${escapeHtml(v.voiceSystems
        .filter(system => system.type === "song" || system.type === "both")
        .map(system => system.name)
        .join("／"))}</p>
    </a>
  `).join("")
}

function filter(){
  const word = norm(q.value.trim())
  const items = vocals
    .filter(v=>{
      const engineNames = v.voiceSystems
        .filter(system => system.type === "song" || system.type === "both")
        .map(system => system.name)

      const target = norm([...searchWords(v), ...engineNames].join(" "))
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
