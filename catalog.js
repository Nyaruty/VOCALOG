import { escapeHtml as e, loadJson, norm, qs } from "./app.js"

export const byId = rows => new Map(rows.map(row => [row.id, row]))
export const lookup = (rows, id) => rows.find(row => row.id.toLowerCase() === String(id).toLowerCase() || row.legacyIds?.includes(id))
export const ja = (a, b) => String(a || "").localeCompare(String(b || ""), "ja")
export const newest = (a,b) => (b.released || "").localeCompare(a.released || "") || ja(a.titleKana,b.titleKana)
export const related = (ids, map) => ids.map(id => map.get(id)).filter(Boolean)
export const names = rows => rows.map(row => row.name).join("・")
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
export function romanizeKana(value) {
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
export const searchAliases = row => (row.aliases || []).flatMap(alias => [
  alias, romanizeKana(norm(alias))
])
export const searchWords = row => [
  row.name,row.nameEn,row.nameKana,romanizeKana(row.nameKana),row.id,
  ...searchAliases(row),...(row.legacyIds || [])
]
export function searchKey(value) {
  return norm(String(value || "").normalize("NFKC").replace(/\p{Script=Latin}/gu, char => char.normalize("NFD").replace(/\p{M}/gu,"")))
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
export const matchesSearch = (target, query) => searchKey(target).includes(searchKey(query))
const isKanaOnly = value => /^[ぁ-ゖァ-ヺー・･／\/！!？?〜～、。\s]+$/.test(String(value || ""))
export const reading = (name, nameKana) =>
  nameKana && !isKanaOnly(name)
    ? `<span class="reading">（${e(nameKana)}）</span>`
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

export async function loadCatalog(includeConfig = true) {
  const [songs, producerRows, vocalRows, config] = await Promise.all(
    (includeConfig ? ["songs","producers","vocals","config"] : ["songs","producers","vocals"]).map(name => loadJson(`./data/${name}.json`))
  )
  return {songs, producers: byId(producerRows), vocals: byId(vocalRows), config}
}

export function reportError(error) {
  const target = qs("content") || qs("list") || qs("weeklyPicks")
  if (target) target.textContent = "データの読み込みに失敗しました。ページを再読み込みしてください"
  console.error(error)
}

export function songTitleMarkup(song) {
  return `<span class="songTitleText">${e(song.title || "無題")}</span>`
}

export function songCard(song, producers, vocals) {
  const credits = [names(related(song.producerIds, producers)), names(related(song.vocalIds, vocals))]
  return `<a class="card cardLink" href="./song.html?id=${encodeURIComponent(song.id)}">
    <h2 class="title">${songTitleMarkup(song)} ${reading(song.title, song.titleKana)}</h2>
    <p class="muted">${e(credits.join("／"))}</p>
    <p class="muted dateLabel">公開：${e(song.released)}</p>
    <p class="muted">${e(song.summary)}</p>
  </a>`
}

