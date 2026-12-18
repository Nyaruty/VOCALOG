import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { niconicoThumbnails } from "../niconico-thumbnails.js"
import { collectThumbnails, safeThumbnailUrl } from "./build-niconico-thumbnails.mjs"

const json = async name => JSON.parse(await readFile(new URL("../data/"+name+".json",import.meta.url),"utf8"))
const songs = (await json("songs")).filter(song=>song.publicationStatus==="published")
globalThis.document = {getElementById:()=>null}
globalThis.fetch=async path=>({ok:true,json:()=>json(path.split("/").at(-1).replace(".json",""))})

const mockBatch = async href=>{
  const url=new URL(href)
  assert.equal(url.origin,"https://snapshot.search.nicovideo.jp")
  assert.equal(url.searchParams.get("fields"),"contentId,thumbnailUrl")
  const ids=[...url.searchParams.entries()].filter(([key])=>key.startsWith("filters[contentId]")).map(([,value])=>value)
  assert.ok(ids.length <= 40)
  return {ok:true,json:async()=>({meta:{status:200},data:[
    ...ids.map(id=>({contentId:id,thumbnailUrl:"https://nicovideo.cdn.nimg.jp/thumbnails/"+id.slice(2)+"/"+id.slice(2)})),
    {contentId:"sm000000",thumbnailUrl:"https://example.org/not-the-video.jpg"}
  ]})}
}
const generated = await collectThumbnails(songs,mockBatch)
assert.equal(Object.keys(generated.thumbnails).length,generated.total)
assert.equal(generated.warnings.length,0)
assert.equal(safeThumbnailUrl("https://evil.test/not-niconico.jpg"),"")
assert.equal(safeThumbnailUrl("http://nicovideo.cdn.nimg.jp/image.jpg"),"")
const failed=await collectThumbnails(songs,async()=>{throw new Error("Offline")})
assert.equal(Object.keys(failed.thumbnails).length,0)
assert.ok(failed.warnings.length>0)
Object.assign(niconicoThumbnails,generated.thumbnails)

const {prepareDetail,loadThumbnail,resetVideoPreviews,resumeVideoPreviews} = await import("../detail-render.js")
for(const song of songs){
  const detail = await prepareDetail("song",song.id)
  assert.doesNotMatch(detail.content,/videoPreviewStatus|読み込み中…/)
  if(song.links.youtube){
    const id = new URL(song.links.youtube).searchParams.get("v")
    assert.ok(detail.content.includes('src="https://i.ytimg.com/vi/'+id+'/hqdefault.jpg"'))
    assert.ok(detail.content.includes('data-platform="youtube"'))
    assert.ok(detail.content.includes('/embed/'+id+'?autoplay=0&amp;playsinline=1"'))
    assert.doesNotMatch(detail.content,/allow="[^"]*autoplay/)
    assert.match(detail.content,/>YouTube<\/span>/)
  }else assert.doesNotMatch(detail.content,/data-platform="youtube"/)
  if(song.links.niconico){
    const id=new URL(song.links.niconico).pathname.split("/").at(-1)
    assert.ok(detail.content.includes('src="'+generated.thumbnails[id]+'"'))
    assert.match(detail.content,/data-platform="niconico"/)
    assert.match(detail.content,/>ニコニコ<\/span>/)
  }else assert.doesNotMatch(detail.content,/data-platform="niconico"/)
  assert.doesNotMatch(detail.content.replace(/<template[\s\S]*?<\/template>/g,""),/(youtube\.com\/embed|embed\.nicovideo\.jp\/watch)\//)
}
const nicoSong=songs.find(song=>song.links.niconico)
const nicoId=new URL(nicoSong.links.niconico).pathname.split("/").at(-1)
delete niconicoThumbnails[nicoId]
assert.match((await prepareDetail("song",nicoSong.id)).content,/<iframe src="https:\/\/embed.nicovideo.jp\/watch\//)

class Node{
  constructor(){this.events={};this.attrs={};this.hidden=false;this.disabled=false}
  addEventListener(name,fn){
    const callbacks=this.events[name]?.callbacks || []
    callbacks.push(fn)
    const dispatch=(event)=>{for(const cb of [...callbacks]) cb(event)}
    dispatch.callbacks=callbacks
    this.events[name]=dispatch
  }
  removeEventListener(name,fn){
    const callbacks=this.events[name]?.callbacks
    if(callbacks){const i=callbacks.indexOf(fn);if(i>=0)callbacks.splice(i,1)}
  }
  setAttribute(name,value){this.attrs[name]=value}
  removeAttribute(name){delete this.attrs[name]}
  focus(){this.focused=true}
}
function makeHost(platform){
  const button=new Node(), image=new Node()
  let attached
  const frameTemplate={cloneNode(){
    const frame=new Node()
    frame.src=platform==="youtube"?"https://www.youtube.com/embed/91R2hdV_-aQ?autoplay=0":"https://embed.nicovideo.jp/watch/sm9"
    frame.allow=platform==="youtube"?"accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture":""
    frame.messages=[]
    frame.contentWindow={postMessage:(message,origin)=>frame.messages.push({message,origin})}
    frame.remove=()=>{if(attached===frame)attached=undefined}
    return frame
  }}
  const template={content:{firstElementChild:frameTemplate}}
  const host={
    dataset:{platform},
    querySelector(selector){return {".videoPreviewButton":button,".videoPreviewImage":image,".videoPreviewTemplate":template}[selector]},
    append(frame){attached=frame}
  }
  return {host,button,image,get attached(){return attached}}
}
const links=[]
globalThis.document={createElement:()=>new Node(),head:{append:node=>links.push(node)}}
for(const coarse of [false,true]){
  globalThis.window={matchMedia:()=>({matches:coarse}),navigator:{userAgent:coarse?"iPhone":"Desktop"}}
  const youtube=makeHost("youtube"),niconico=makeHost("niconico")
  const content={querySelectorAll:()=>[youtube.host,niconico.host]}
  loadThumbnail(content,{})
  assert.ok(youtube.attached)
  assert.ok(niconico.attached)
  assert.equal(new URL(youtube.attached.src).searchParams.get("autoplay"),"0")
  assert.doesNotMatch(youtube.attached.allow,/autoplay/)
  assert.equal(niconico.attached.src,"https://embed.nicovideo.jp/watch/sm9")
  for(const media of [youtube,niconico]){
    assert.equal(media.button.attrs["aria-busy"],"true")
    assert.equal(media.button.hidden,false)
    assert.equal(media.button.disabled,true)
    media.image.events.error()
    assert.equal(media.image.src,"./assets/song-placeholder.svg")
    const frame=media.attached
    media.button.events.click({detail:1})
    assert.equal(media.attached,frame)
    media.attached.events.load()
    assert.equal(media.button.hidden,true)
    assert.equal(media.button.attrs["aria-busy"],undefined)
    assert.equal(media.attached.messages.length,0)
  }
  resetVideoPreviews(content)
  assert.equal(youtube.attached,undefined)
  assert.equal(niconico.attached,undefined)
  resumeVideoPreviews(content)
  assert.ok(youtube.attached)
  assert.ok(niconico.attached)
  assert.equal(new URL(youtube.attached.src).searchParams.get("autoplay"),"0")
  resetVideoPreviews(content)
}
assert.deepEqual(new Set(links.map(node=>node.href)),new Set(["https://www.youtube.com","https://embed.nicovideo.jp"]))
console.log("Unified preloading and native playback on desktop and mobile, no autoplay, history restore, and thumbnail fallback passed.")
