import { headerHtml, qs, setPageReady } from "./app.js"
import { reportError } from "./catalog.js"
import { mountPage } from "./page-renderers.js"

qs("header").innerHTML = headerHtml("songs")
setPageReady(mountPage("index", qs, location.search).catch(reportError))
