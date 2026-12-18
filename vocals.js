import { headerHtml, qs, setPageReady } from "./app.js"
import { reportError } from "./catalog.js"
import { mountPage } from "./page-renderers.js"

qs("header").innerHTML = headerHtml("vocals")
setPageReady(mountPage("vocals", qs, location.search).catch(reportError))
