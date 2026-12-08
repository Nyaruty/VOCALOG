export function escapeHtml(str){
  return String(str).replace(/[&<>"']/g, m => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[m]))
}
export function norm(s){ return String(s||"").normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0)-96)) }
export function qs(id){ return document.getElementById(id) }
export function getParam(name){ return new URLSearchParams(location.search).get(name) }

export function normalizeSong(song) {
  return {
    ...song,
    publicationStatus: song.publicationStatus ?? "published",
    producerIds: song.producerIds ?? (song.producerId === undefined ? [] : [song.producerId]),
    vocalIds: song.vocalIds ?? (song.vocalId === undefined ? [] : [song.vocalId])
  }
}

export function currentMonth() {
  return new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Tokyo", year:"numeric", month:"2-digit"}).format(new Date())
}

export function recommendationMonth(song) {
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

export async function loadJson(path) {
  const key = path.split("/").at(-1).replace(/\.json$/, "")
  const producersOnline = key === "producers" && globalThis.location?.protocol !== "file:"
  let data = producersOnline ? undefined : globalThis.vocalogFallbackData?.[key]
  if (data === undefined) {
    try {
      const response = await fetch(path, {cache: "no-cache", signal: AbortSignal.timeout(8000)})
      if (!response.ok) throw new Error(path + " " + response.status)
      data = await response.json()
      const valid = key === "config"
        ? Array.isArray(data?.genres) && Array.isArray(data?.recommendTags)
        : Array.isArray(data) && data.every(row => typeof row?.id === "string"
            && (row.aliases === undefined || Array.isArray(row.aliases)))
          && (key !== "songs" || data.every(song => typeof song.title === "string" &&
            [normalizeSong(song).producerIds, normalizeSong(song).vocalIds, song.genres, song.recommendTags, song.tags].every(Array.isArray)))
          && (key !== "producers" || data.every(row => typeof row.name === "string"))
          && (key !== "history" || data.every(row => typeof row.date === "string" && typeof row.title === "string"))
          && (key !== "vocals" || data.every(vocal => Array.isArray(vocal?.voiceSystems) && vocal.voiceSystems.length > 0 && vocal.voiceSystems.every(name => typeof name === "string" && name.trim())))
      if (!valid) throw new Error("データ形式が異なります")
    } catch (error) {
      if (producersOnline) throw error
      data = (await fallbackData())?.[key]
    }
  }
  if (data === undefined) throw new Error(path + " のデータがありません")
  if (key === "songs") return data.map(normalizeSong).filter(song => song.publicationStatus === "published")
  return data
}

export function headerHtml(active){
  const a = (x)=> x===active ? 'aria-current="page"' : ""
  const dark = document.documentElement?.getAttribute("data-theme") === "dark"
  const themeIcon = dark ? "🩷" : "💜"
  return `
  <header class="header">
    <div class="wrap">
      <div class="headerRow">
        <a class="brand" href="./index.html">
          <h1 class="logo">VOCALOG</h1>
          <span class="sub">ボカログ</span>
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
