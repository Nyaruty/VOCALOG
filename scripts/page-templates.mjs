import { readFile, writeFile } from "node:fs/promises"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../",import.meta.url))
export async function writePageTemplates(dest = root){
  const pages = ["index","producers","vocals","history","new","recommend","request","contact"]
  const templates = {}
  for(const page of pages){
    const html = await readFile(resolve(root,page+".html"),"utf8")
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1]
    const title = html.match(/<title>(.*?)<\/title>/)?.[1]
    if(main === undefined || !title) throw new Error("Missing page template: "+page)
    const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1]
    const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1]
    templates[page] = {main,title,active:page==="index"?"songs":page,description,canonical}
  }
  await writeFile(resolve(dest,"page-templates.js"),"export const pageTemplates = "+JSON.stringify(templates,null,2)+"\n")
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) await writePageTemplates()
