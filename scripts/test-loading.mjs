
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import vm from "node:vm"

const read = name => readFile(new URL("../"+name, import.meta.url),"utf8")
const asset = await read("assets/catalog-data.js")
const online = await read("scripts/../page-loader.js")
let scripts = []
let protocol = "https:"
let fail = true
globalThis.location = {get protocol(){return protocol}}
globalThis.document = {
  currentScript: {dataset:{page:"songlist"},src:"https://example.test/project/page-loader.js"},
  createElement: () => ({dataset:{}}),
  getElementById: () => null,
  querySelector: () => null,
  head: {append(script){
    scripts.push(script.src)
    if (script.src.endsWith("catalog-data.js") && fail) vm.runInThisContext(asset)
    script.onload()
  }}
}
globalThis.fetch = async () => fail ? {ok:false,status:404} : {ok:true,json:async()=>[]}
const {loadJson} = await import("../app.js")
const [songs, config, vocals] = await Promise.all(
  ["songs","config","vocals"].map(name=>loadJson("./data/"+name+".json"))
)
assert.equal(songs.length,globalThis.vocalogFallbackData.songs.filter(song=>(song.publicationStatus ?? "published")==="published").length)
assert.ok(songs.every(song=>song.publicationStatus==="published"))
assert.equal(config.genres.length,11)
assert.equal(vocals.length,globalThis.vocalogFallbackData.vocals.length)
assert.deepEqual(scripts,["./assets/catalog-data.js"])
scripts = []
vm.runInThisContext(online)
await new Promise(resolve=>setImmediate(resolve))
assert.deepEqual(scripts,["https://example.test/project/songlist.js"])
scripts = []
protocol = "file:"
document.currentScript.src = "file:///C:/VOCALOG/page-loader.js"
vm.runInThisContext(online)
await new Promise(resolve=>setImmediate(resolve))
assert.deepEqual(scripts,["file:///C:/VOCALOG/assets/catalog-data.js","file:///C:/VOCALOG/assets/offline.js"])
const canonical = JSON.parse(await read("data/songs.json"))
assert.deepEqual(canonical,globalThis.vocalogFallbackData.songs)
console.log("Passed HTTP 404 recovery, shared fallback load, file/HTTP bootstrap paths and data freshness.")


const producers = JSON.parse(await read("data/producers.json"))
protocol = "https:"
const fresh = [{...producers[0], aliases:["test-alias"]}, ...producers.slice(1)]
globalThis.fetch = async () => ({ok:true,json:async()=>fresh})
assert.deepEqual(await loadJson("./data/producers.json"),fresh)
globalThis.fetch = async () => ({ok:false,status:404})
await assert.rejects(loadJson("./data/producers.json"), /404/)
protocol = "file:"
assert.deepEqual(await loadJson("./data/producers.json"),producers)
