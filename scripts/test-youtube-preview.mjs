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

const {prepareDetail,loadThumbnail,resetVideoPreviews} = await import("../detail-render.js")
for(const song of songs){
  const detail = await prepareDetail("song",song.id)
  if(song.links.youtube){
    const id = new URL(song.links.youtube).searchParams.get("v")
    assert.ok(detail.content.includes('src="https://i.ytimg.com/vi/'+id+'/hqdefault.jpg"'))
    assert.ok(detail.content.includes('data-platform="youtube"'))
    assert.ok(detail.content.includes('/embed/'+id+'?autoplay=1&amp;playsinline=1"'))
    assert.match(detail.content,/allow="accelerometer; autoplay;/)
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
  const button=new Node(), image=new Node(), status=new Node()
  status.hidden=true
  let attached
  const frameTemplate={cloneNode(){
    const frame=new Node()
    frame.src=platform==="youtube"?"https://www.youtube.com/embed/91R2hdV_-aQ?autoplay=1":"https://embed.nicovideo.jp/watch/sm9"
    frame.messages=[]
    frame.contentWindow={postMessage:(message,origin)=>frame.messages.push({message,origin})}
    frame.remove=()=>{if(attached===frame)attached=undefined}
    return frame
  }}
  const template={content:{firstElementChild:frameTemplate}}
  const host={
    dataset:{platform},
    querySelector(selector){return {".videoPreviewButton":button,".videoPreviewImage":image,".videoPreviewStatus":status,".videoPreviewTemplate":template}[selector]},
    append(frame){attached=frame}
  }
  return {host,button,image,status,get attached(){return attached}}
}
const youtube=makeHost("youtube"),niconico=makeHost("niconico")
const content={querySelectorAll:()=>[youtube.host,niconico.host]}
const links=[]
const windowEvents=new Node()
globalThis.window={
  addEventListener:windowEvents.addEventListener.bind(windowEvents),
  removeEventListener:windowEvents.removeEventListener.bind(windowEvents)
}
globalThis.document={createElement:()=>new Node(),head:{append:node=>links.push(node)}}
loadThumbnail(content,{})
assert.equal(links.length,0)
for(const media of [youtube,niconico]){
  assert.equal(media.attached,undefined)
  media.image.events.error()
  assert.equal(media.image.src,"./assets/song-placeholder.svg")
  media.button.events.pointerenter()
  media.button.events.focus()
  media.button.events.click({detail:0})
  assert.ok(media.attached)
  assert.equal(media.button.disabled,true)
  assert.equal(media.button.hidden,false)
  assert.equal(media.status.hidden,false)
  const first=media.attached
  media.button.events.click({detail:1})
  assert.equal(media.attached,first)
  if(media===niconico){
    const url=new URL(first.src)
    const playerId=url.searchParams.get("playerId")
    assert.equal(url.searchParams.get("jsapi"),"1")
    assert.ok(first.allow.includes("autoplay"))
    assert.equal(first.messages.length,0)
    const ready={origin:"https://embed.nicovideo.jp",source:first.contentWindow,data:{eventName:"loadComplete",playerId}}
    windowEvents.events.message({...ready,origin:"https://example.org"})
    assert.equal(first.messages.length,0)
    windowEvents.events.message({...ready,source:{}})
    assert.equal(first.messages.length,0)
    windowEvents.events.message({...ready,data:{...ready.data,playerId:"wrong"}})
    assert.equal(first.messages.length,0)
    windowEvents.events.message(ready)
    assert.deepEqual(first.messages,[{message:{eventName:"play",sourceConnectorType:1,playerId},origin:"https://embed.nicovideo.jp"}])
    windowEvents.events.message(ready)
    assert.equal(first.messages.length,1)
  }
  media.attached.events.load()
  assert.equal(media.button.hidden,true)
  assert.equal(media.attached.focused,true)
  assert.equal(media.status.hidden,true)
}
assert.deepEqual(links.map(node=>node.href),["https://www.youtube.com","https://embed.nicovideo.jp"])
resetVideoPreviews(content)
for(const media of [youtube,niconico]){
  assert.equal(media.attached,undefined)
  assert.equal(media.button.hidden,false)
  assert.equal(media.button.disabled,false)
}
niconico.button.events.click({detail:1})
const cancelled=niconico.attached
const cancelledId=new URL(cancelled.src).searchParams.get("playerId")
resetVideoPreviews(content)
windowEvents.events.message({origin:"https://embed.nicovideo.jp",source:cancelled.contentWindow,data:{eventName:"loadComplete",playerId:cancelledId}})
assert.equal(cancelled.messages.length,0)
console.log("Both thumbnail previews, click-to-autoplay, Niconico message validation, cancellation, reset and API-failure fallback passed.")
