import { readFile, writeFile } from "node:fs/promises"

const root = new URL("../", import.meta.url)
const data = async name => JSON.parse(await readFile(new URL(`data/${name}.json`, root), "utf8"))
const [songs, producers, vocals] = await Promise.all(["songs", "producers", "vocals"].map(data))
const names = list => new Map(list.map(row => [row.id, row.name]))
const producerNames = names(producers)
const vocalNames = names(vocals)
const ordered = [...songs].sort((a, b) =>
  (a.titleKana || a.title).localeCompare(b.titleKana || b.title, "ja") || a.id.localeCompare(b.id)
)
const cell = value => String(value || "?").replace(/[\r\n]+/g, " ").replaceAll("|", "\\|")
const credits = (ids, map) => ids.map(id => map.get(id)).filter(Boolean).join("・")
const runtime = song => song.duration
  ? `${Math.floor(song.duration / 60)}:${String(song.duration % 60).padStart(2, "0")}`
  : ""
const out = [
  "# VOCALOG 全曲データ一覧",
  "",
  `収録 ${songs.length}曲。公開 ${songs.filter(song => song.publicationStatus === "published").length}曲。`,
  "「?」は未登録・未確認です。確認できない値は推測で補完していません。",
  "",
  "| 曲名・ID | 作者 | 歌声 | 公開 | 再生時間 | ジャンル・説明 | 状態・動画 |",
  "| --- | --- | --- | --- | --- | --- | --- |"
]
for (const song of ordered) {
  const state = song.publicationStatus === "published" ? "公開" : "保留"
  const links = [
    song.links.youtube && `[YouTube](${song.links.youtube})`,
    song.links.niconico && `[ニコニコ](${song.links.niconico})`
  ].filter(Boolean)
  out.push(`| ${[
    `${song.title} / ${song.id}`,
    credits(song.producerIds, producerNames),
    credits(song.vocalIds, vocalNames),
    song.released,
    runtime(song),
    [...song.genres, song.summary].filter(Boolean).join(" / "),
    [state, ...links].join(" / ")
  ].map(cell).join(" | ")} |`)
}
await writeFile(new URL("SONGS.md", root), `${out.join("\n")}\n`)
