import { headerHtml, norm, qs, setPageReady } from "./app.js"
import { ja, loadCatalog, searchKey, newest, options, related, reportError, romanizeKana, searchAliases, searchWords, songCard } from "./catalog.js"

qs("header").innerHTML = headerHtml("songs")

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

setPageReady(main().catch(reportError))
