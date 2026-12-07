import { readFile } from 'node:fs/promises'
import { validateSchema, validDate } from './schema-check.mjs'

import { normalizeSong, recommendationMonth } from '../app.js'

const read = async (file) => JSON.parse(await readFile(new URL('../'+file,import.meta.url),'utf8'))
const names = ['songs','vocals','producers','history','config']
const data = {}
const errors = []
for (const name of names) {
  const [rows,schema] = await Promise.all([read('data/'+name+'.json'),read('schemas/'+name+'.schema.json')])
  data[name] = name === "songs" && Array.isArray(rows)
    ? rows.map(row => row && typeof row === "object" && !Array.isArray(row) ? normalizeSong(row) : row)
    : rows
  errors.push(...validateSchema(schema,data[name],name))
}
function requireRule(ok,message) {
  if (!ok) errors.push(message)
}
function idsFor(rows,table) {
  const keys = new Set()
  for (const row of rows) {
    for (const key of [row.id,...(row.legacyIds || [])]) {
      requireRule(!keys.has(key), `${table}: duplicate ID or redirect ${key}`)
      keys.add(key)
    }
  }
  return new Map(rows.map(r=>[r.id,r]))
}
if (!errors.length) {
  const songs = idsFor(data.songs,'songs')
  const vocals = idsFor(data.vocals,'vocals')
  const producers = idsFor(data.producers,'producers')
  idsFor(data.history,'history')
  for (const s of songs.values()) {
    for (const id of s.vocalIds) requireRule(vocals.has(id),`${s.id}: missing vocal ${id}`)
    for (const id of s.producerIds) requireRule(producers.has(id),`${s.id}: missing producer ${id}`)
    for (const g of s.genres) requireRule(data.config.genres.includes(g),`${s.id}: invalid genre ${g}`)
    for (const t of s.recommendTags) requireRule(data.config.recommendTags.includes(t),`${s.id}: invalid feature ${t}`)
    const {youtube,niconico} = s.links
    requireRule(!youtube || /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(youtube),s.id+': invalid YouTube video link')
    requireRule(!niconico || /^https:\/\/www\.nicovideo\.jp\/watch\/sm\d+$/.test(niconico),s.id+': invalid Niconico video link')
    requireRule(!s.recommendedAddedDate || (s.recommended && recommendationMonth(s)),s.id+": recommendation month requires a recommended song and a month")
    requireRule(!(s.producerId !== undefined && (s.producerIds.length !== 1 || s.producerIds[0] !== s.producerId)),s.id+": conflicting producer IDs")
    requireRule(!(s.vocalId !== undefined && (s.vocalIds.length !== 1 || s.vocalIds[0] !== s.vocalId)),s.id+": conflicting vocal IDs")
  }
  for (const p of producers.values()) {
    requireRule(!Object.hasOwn(p, "featuredSongIds"), p.id+": use isRepresentative in songs.json")
    if (p.debuted?.length === 7) requireRule(/-(0[1-9]|1[0-2])$/.test(p.debuted),p.id+': invalid month')
    if (p.debuted?.length === 10) requireRule(validDate(p.debuted),p.id+': invalid debut date')
  }
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else {
  console.log(names.map(n=>n+': '+(Array.isArray(data[n])?data[n].length:'OK')).join(', '))
  console.log('Published songs: '+data.songs.filter(row=>row.publicationStatus==='published').length)
}
