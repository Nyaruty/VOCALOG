import { normalizeSong, norm } from '../app.js'
import { matchesSearch, romanizeKana, searchAliases, searchWords } from '../catalog.js'

// Derive expected results from the current catalog, not a fixed number of matches.
// Explicit known-song/producer assertions in the suites still test search behavior.
export async function catalogExpectations(read) {
  const songs = JSON.parse(await read('data/songs.json')).map(normalizeSong)
    .filter(song => song.publicationStatus === 'published')
  const producers = JSON.parse(await read('data/producers.json'))
    .filter(row => row.publicationStatus === 'published')
  const vocals = JSON.parse(await read('data/vocals.json'))
    .filter(row => row.publicationStatus === 'published')
  const producerMap = new Map(producers.map(row => [row.id, row]))
  const vocalMap = new Map(vocals.map(row => [row.id, row]))
  const labels = (ids, map) => ids.flatMap(id => map.has(id) ? searchWords(map.get(id)) : [])
  const songText = song => [
    song.title, song.titleEn, song.titleKana, romanizeKana(norm(song.titleKana)),
    song.id, ...searchAliases(song), ...(song.legacyIds || []),
    ...labels(song.producerIds, producerMap), ...labels(song.vocalIds, vocalMap)
  ].join(' ')
  const ja = (a,b) => String(a || '').localeCompare(String(b || ''), 'ja')
  return {
    songs, producers, vocals,
    songIds(query = '', { tag = '', genre = '', feature = '' } = {}) {
      return songs.filter(song =>
        (!query.trim() || matchesSearch(songText(song), query)) &&
        (!tag || song.tags.includes(tag)) &&
        (!genre || song.genres.includes(genre)) &&
        (!feature || song.recommendTags.includes(feature))
      ).map(song => song.id)
    },
    producerIds(query = '') {
      return producers.filter(row => !query.trim() || matchesSearch(searchWords(row).join(' '), query))
        .map(row => row.id)
    },
    producerOrder(mode) {
      return [...producers].sort((a,b) => {
        const kana = ja(a.nameKana || a.name, b.nameKana || b.name)
        if (mode === 'kana') return kana
        if (!a.debuted || !b.debuted) return Number(!a.debuted) - Number(!b.debuted) || kana
        return (mode === 'new' ? b.debuted.localeCompare(a.debuted) : a.debuted.localeCompare(b.debuted)) || kana
      }).map(row => row.id)
    },
    songOrder(mode) {
      return [...songs].sort((a,b) => mode === 'kana'
        ? ja(a.titleKana,b.titleKana) || ja(a.title,b.title)
        : (mode === 'new' ? (b.released || '').localeCompare(a.released || '') : (a.released || '').localeCompare(b.released || ''))
          || ja(a.titleKana,b.titleKana)).map(row => row.id)
    }
  }
}
