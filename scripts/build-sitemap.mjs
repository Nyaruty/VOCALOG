import { readFile, writeFile } from 'node:fs/promises'
const root = new URL('../',import.meta.url)
const read = path => readFile(new URL(path,root),'utf8')
const write = (path,body) => writeFile(new URL(path,root),body)
const datasets = Object.fromEntries(await Promise.all(
  ['songs','vocals','producers','config','history'].map(async name=>[name,JSON.parse(await read('data/'+name+'.json'))])
))

const site = new URL('https://' + (await read('CNAME')).trim())
const staticPaths = ['', 'producers.html', 'vocals.html', 'history.html', 'new.html', 'recommend.html', 'request.html', 'contact.html']
const detailPaths = [
  ...datasets.songs.filter(song => (song.publicationStatus ?? 'published') === 'published').map(song => ['song', song]),
  ...datasets.producers.filter(row => row.publicationStatus === "published").map(producer => ['producer', producer]),
  ...datasets.vocals.filter(row => row.publicationStatus === "published").map(vocal => ['vocal', vocal])
].map(([page, row]) => page + '.html?id=' + encodeURIComponent(row.id))
const urls = [...staticPaths, ...detailPaths].map(path => '  <url><loc>' + new URL(path, site).href + '</loc></url>')
await write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>\n')
await write('robots.txt', 'User-agent: *\nSitemap: ' + new URL('sitemap.xml', site).href + '\n')
