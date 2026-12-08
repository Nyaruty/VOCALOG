import { readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { isDeepStrictEqual } from 'node:util'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const read = async path => JSON.parse(await readFile(new URL('../'+path, import.meta.url), 'utf8'))
const base = process.argv[2]
if (!base || !/^[a-f0-9]{40,64}$/i.test(base)) throw Error('A valid previous commit is required')
const before = JSON.parse(execFileSync('git', ['show', `${base}:data/producers.json`], {cwd:root, encoding:'utf8'}))
const after = await read('data/producers.json')
const songs = await read('data/songs.json')
function index(rows) {
  const map = new Map()
  for (const row of rows) {
    if (typeof row.id !== 'string' || !row.id || map.has(row.id)) throw Error('Invalid or duplicate producer ID: '+row.id)
    map.set(row.id,row)
  }
  return map
}
const old = index(before), current = index(after)
const added = after.filter(p=>!old.has(p.id))
const removed = before.filter(p=>!current.has(p.id))
const withoutId = ({id,...rest})=>rest
const same = (a,b)=>isDeepStrictEqual(withoutId(a),withoutId(b))
const changes = new Map()
for (const p of removed) {
  const matches = added.filter(q=>same(p,q))
  if (matches.length === 1 && removed.filter(q=>same(q,matches[0])).length === 1) changes.set(p.id,matches[0].id)
  else if (songs.some(s=>s.producerId===p.id || s.producerIds?.includes(p.id))) throw Error(`Cannot safely identify replacement for ${p.id}. Change only the ID in a separate commit, or update song references explicitly.`)
}
if (changes.size) {
  // Preserve the existing JSON formatting by replacing only producer ID values.
  const path = new URL('../data/songs.json',import.meta.url)
  const source = await readFile(path,'utf8')
  const replace = id=>changes.get(id)??id
  const updated = source.replace(/("producerIds"\s*:\s*\[)([^\]]*)(\])|("producerId"\s*:\s*)("(?:\\.|[^"\\])*")/g, (all,start,body,end,single,value)=> start ? start+body.replace(/"(?:\\.|[^"\\])*"/g,v=>JSON.stringify(replace(JSON.parse(v))))+end : single+JSON.stringify(replace(JSON.parse(value))))
  const expected = songs.map(s=>({...s,...(s.producerIds ? {producerIds:s.producerIds.map(replace)}:{}),...(s.producerId!==undefined?{producerId:replace(s.producerId)}:{})}))
  if (!isDeepStrictEqual(JSON.parse(updated),expected)) throw Error('Unexpected song changes; no files written')
  await writeFile(path,updated)
}
console.log('Producer ID changes:',Object.fromEntries(changes))
