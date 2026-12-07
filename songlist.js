import { headerHtml, norm, qs } from "./app.js"
import { empty, ja, loadCatalog, matchesSearch, newest, options, related, reportError, romanizeKana, searchAliases, searchWords, songCard } from "./catalog.js"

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
    qs("list").innerHTML = rows.map(s => songCard(s,producers,vocals)).join("") || empty
  }
  for (const control of controls) control.addEventListener(control === q ? "input" : "change",render)
  render()
}

main().catch(reportError)
