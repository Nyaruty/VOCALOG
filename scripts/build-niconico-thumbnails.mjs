import { readFile, writeFile } from "node:fs/promises"
import { resolve } from "node:path"

const endpoint = "https://snapshot.search.nicovideo.jp/api/v2/snapshot/video/contents/search"
const root = new URL("../",import.meta.url)
const videoPattern = /^https:\/\/www\.nicovideo\.jp\/watch\/(sm\d+)$/
const batchSize = 40

export function safeThumbnailUrl(value){
  try{
    const url = new URL(value)
    if(url.protocol !== "https:" || url.username || url.password || url.port || !url.hostname.endsWith(".nimg.jp")) return ""
    return url.href
  }catch{return ""}
}

export async function collectThumbnails(songs,request = globalThis.fetch){
  const ids = [...new Set(songs.filter(song=>(song.publicationStatus ?? "published")==="published")
    .map(song=>song.links?.niconico?.match(videoPattern)?.[1]).filter(Boolean))]
  const batches = []
  for(let i=0;i<ids.length;i+=batchSize) batches.push(ids.slice(i,i+batchSize))
  const thumbnails = {}
  const warnings = []

  for(let i=0;i<batches.length;i+=2){
    await Promise.all(batches.slice(i,i+2).map(async batch=>{
      const url = new URL(endpoint)
      url.search = new URLSearchParams({q:"",targets:"title",fields:"contentId,thumbnailUrl",_sort:"-startTime",_limit:String(batch.length),_context:"VOCALOG"}).toString()
      batch.forEach((id,index)=>url.searchParams.set("filters[contentId]["+index+"]",id))
      try{
        const response = await request(url.href,{
          headers:{"User-Agent":"VOCALOG (https://vocalog.jp)"},
          signal:AbortSignal.timeout(7000)
        })
        if(!response.ok) throw new Error("HTTP "+response.status)
        const body = await response.json()
        if(body.meta?.status!==200 || !Array.isArray(body.data)) throw new Error("Invalid snapshot response")
        for(const row of body.data){
          if(!batch.includes(row.contentId)) continue
          const thumbnail = safeThumbnailUrl(row.thumbnailUrl)
          if(thumbnail) thumbnails[row.contentId] = thumbnail
        }
      }catch(error){
        warnings.push("Niconico thumbnail batch: "+error.message)
      }
    }))
  }

  return {thumbnails:Object.fromEntries(Object.entries(thumbnails).sort(([a],[b])=>a.localeCompare(b))),total:ids.length,warnings}
}

export async function writeNiconicoThumbnails(dest,request = globalThis.fetch){
  const songs = JSON.parse(await readFile(new URL("data/songs.json",root),"utf8"))
  const result = await collectThumbnails(songs,request)
  await writeFile(resolve(dest,"niconico-thumbnails.js"),"export const niconicoThumbnails = "+JSON.stringify(result.thumbnails,null,2)+"\n")
  for(const warning of result.warnings) console.warn(warning)
  console.log("Niconico thumbnails: "+Object.keys(result.thumbnails).length+"/"+result.total+" (original embed used when unavailable)")
  return result
}
