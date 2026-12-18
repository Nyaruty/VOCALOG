import { headerHtml, qs, setPageReady } from "./app.js"
import { reportError } from "./catalog.js"
import { mountPage } from "./page-renderers.js"

qs("header").innerHTML = headerHtml("recommend")
setPageReady(mountPage("recommend", qs, location.search).catch(reportError))
