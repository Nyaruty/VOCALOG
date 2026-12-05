import { readFile } from 'node:fs/promises'
import { validateSchema, validDate } from './schema-check.mjs'

const read = async (file) => JSON.parse(await readFile(new URL('../'+file,import.meta.url),'utf8'))
const names = ['songs','vocals','producers','history','config']
const data = {}
const errors = []
for (const name of names) {
  const [rows,schema] = await Promise.all([read('data/'+name+'.json'),read('schemas/'+name+'.schema.json')])
  data[name] = rows
  errors.push(...validateSchema(schema,rows,name))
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
    idsFor(s.versions,s.id+' versions')
    for (const item of [s,...s.versions]) {
      const {youtube,niconico} = item.links
      requireRule(!youtube || /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(youtube),s.id+': invalid YouTube video link')
      requireRule(!niconico || /^https:\/\/www\.nicovideo\.jp\/watch\/sm\d+$/.test(niconico),s.id+': invalid Niconico video link')
    }
    requireRule(!s.isWeeklyPromoted || s.recommended,s.id+': weekly recommendation needs recommended')
  }
  for (const p of producers.values()) {
    for (const id of p.featuredSongIds) requireRule(songs.get(id)?.producerIds.includes(p.id),`${p.id}: invalid featured song ${id}`)
    const precision = p.debuted ? ({4:'year',7:'month',10:'day'})[p.debuted.length] : null
    requireRule(p.debutedPrecision === precision,p.id+': debut date/precision mismatch')
    if (p.debuted?.length === 7) requireRule(/-(0[1-9]|1[0-2])$/.test(p.debuted),p.id+': invalid month')
    if (p.debuted?.length === 10) requireRule(validDate(p.debuted),p.id+': invalid debut date')
  }
  for (const v of vocals.values()) if (v.birthday) requireRule(validDate('2000-'+v.birthday),v.id+': invalid birthday')
  for (const row of [...data.songs,...data.vocals,...data.producers]) {
    const latest = row.sources.map(x=>x.checkedAt).sort().at(-1) || null
    requireRule(row.checkedAt === latest,row.id+': latest source check mismatch')
  }
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else {
  console.log(names.map(n=>n+': '+(Array.isArray(data[n])?data[n].length:'OK')).join(', '))
  console.log('Published songs: '+data.songs.filter(row=>row.publicationStatus==='published').length)
}
