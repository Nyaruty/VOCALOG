import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"

const json = async name => JSON.parse(await readFile(new URL("../data/"+name+".json",import.meta.url),"utf8"))
const songs = (await json("songs")).filter(song=>song.publicationStatus==="published")
globalThis.document = {getElementById:()=>null}
globalThis.fetch = async path=>({ok:true,json:()=>json(path.split("/").at(-1).replace(".json",""))})

const {prepareDetail,warmVideoPlayers,resetVideoPreviews,resumeVideoPreviews} = await import("../detail-render.js")
for(const song of songs){
  const detail = await prepareDetail("song",song.id)
  assert.doesNotMatch(detail.content,/videoPreview|読み込み中…|<template\b/)
  const frames = [...detail.content.matchAll(/<iframe\b[^>]*>/g)].map(match=>match[0])
  assert.equal(frames.length,Number(Boolean(song.links.youtube))+Number(Boolean(song.links.niconico)),song.id)
  for(const frame of frames) assert.match(frame,/loading="eager"/)
  if(song.links.youtube){
    const id = new URL(song.links.youtube).searchParams.get("v")
    assert.ok(frames.some(frame=>frame.includes('/embed/'+id+'?autoplay=0&amp;playsinline=1"')))
    assert.doesNotMatch(detail.content,/allow="[^"]*autoplay/)
  }
  if(song.links.niconico){
    const id = new URL(song.links.niconico).pathname.split("/").at(-1)
    assert.ok(frames.some(frame=>frame.includes('src="https://embed.nicovideo.jp/watch/'+id+'"')))
  }
  if(frames.length) assert.doesNotMatch(detail.content,/class="songFallback"/)
}

const origins = ["https://www.youtube.com","https://embed.nicovideo.jp"]
const html = await readFile(new URL("../song.html",import.meta.url),"utf8")
for(const origin of origins) assert.ok(html.includes('<link rel="preconnect" href="'+origin+'">'))
const connections = []
globalThis.document = {createElement:()=>({}),head:{querySelector:()=>null,append:link=>connections.push(link)}}
warmVideoPlayers()
warmVideoPlayers()
assert.deepEqual(connections.map(link=>link.href),origins)
assert.ok(connections.every(link=>link.rel==="preconnect"))

function frame(source){
  const attrs = {src:source}
  return {
    getAttribute:name=>attrs[name] ?? null,
    removeAttribute:name=>delete attrs[name],
    setAttribute:(name,value)=>attrs[name]=value
  }
}

for(const coarse of [false,true]){
  globalThis.window={matchMedia:()=>({matches:coarse})}
  const sources=["https://www.youtube.com/embed/91R2hdV_-aQ?autoplay=0&playsinline=1","https://embed.nicovideo.jp/watch/sm9"]
  const frames=sources.map(frame)
  const main={querySelectorAll:selector=>{assert.equal(selector,".songMedia iframe");return frames}}
  resumeVideoPreviews(main)
  assert.deepEqual(frames.map(frame=>frame.getAttribute("src")),sources)
  resetVideoPreviews(main)
  resetVideoPreviews(main)
  assert.deepEqual(frames.map(frame=>frame.getAttribute("src")),[null,null])
  resumeVideoPreviews(main)
  resumeVideoPreviews(main)
  assert.deepEqual(frames.map(frame=>frame.getAttribute("src")),sources)
}
console.log("Native eager-loaded players, no custom overlays, preconnect, no autoplay, and history restoration passed.")
