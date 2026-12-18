import { headerHtml, qs, setPageReady } from "./app.js"
import { reportError } from "./catalog.js"
import { mountPage } from "./page-renderers.js"

qs("header").innerHTML = headerHtml("history")
setPageReady(mountPage("history", qs, location.search).catch(reportError))
