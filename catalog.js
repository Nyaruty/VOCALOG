import { escapeHtml as e, loadJson, norm, qs } from "./app.js"

export const byId = rows => new Map(rows.map(row => [row.id, row]))
export const lookup = (rows, id) => rows.find(row => row.id === id || row.legacyIds?.includes(id))
export const ja = (a, b) => String(a || "").localeCompare(String(b || ""), "ja")
export const newest = (a,b) => (b.released || "").localeCompare(a.released || "") || ja(a.titleKana,b.titleKana)
export const related = (ids, map) => ids.map(id => map.get(id)).filter(Boolean)
export const names = rows => rows.map(row => row.name).join("・")
export const searchWords = row => [row.name,row.nameEn,row.nameKana,...(row.aliases || [])]
export const systems = row => row.voiceSystems.map(x => x.name).join(" / ")
export const empty = '<p class="muted">該当するデータはありません。</p>'
export const isKanaOnly = value => /^(?:[ぁ-ゖー・･\s]+|[ァ-ヺー・･\s]+)$/.test(String(value || ""))
export const reading = (name, nameKana) =>
  nameKana && !isKanaOnly(name)
    ? `<span class="reading">(${e(nameKana)})</span>`
    : ""

export function link(url, label) {
  try {
    const parsed = new URL(url)
    if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password) return ""
    return `<a class="link" target="_blank" rel="noopener" href="${e(parsed.href)}">${e(label)}</a>`
  } catch {
    return ""
  }
}

export function options(select, values) {
  for (const value of values) {
    const option = document.createElement("option")
    option.value = option.textContent = value
    select.append(option)
  }
}

export async function loadCatalog() {
  const [songs, producerRows, vocalRows, config] = await Promise.all(
    ["songs","producers","vocals","config"].map(name => loadJson(`./data/${name}.json`))
  )
  return {songs, producers: byId(producerRows), vocals: byId(vocalRows), config}
}

export function reportError(error) {
  const target = qs("content") || qs("list") || qs("weeklyPicks")
  if (target) target.textContent = "データの読み込みに失敗しました。ページを再読み込みしてください。"
  console.error(error)
}

export function songCard(song, producers, vocals) {
  const credits = [names(related(song.producerIds, producers)), names(related(song.vocalIds, vocals))]
  return `<a class="card cardLink" href="./song.html?id=${encodeURIComponent(song.id)}">
    <h2 class="title">${e(song.title)} ${reading(song.title, song.titleKana)}</h2>
    <p class="muted">${e(credits.join(" / "))}</p>
    <p class="muted dateLabel">公開：${e(song.released)}</p>
    <p class="muted">${e(song.summary)}</p>
  </a>`
}

