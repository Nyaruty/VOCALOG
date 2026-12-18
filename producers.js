import { headerHtml, qs, setPageReady } from "./app.js"
import { reportError } from "./catalog.js"
import { mountPage } from "./page-renderers.js"

qs("header").innerHTML = headerHtml("producers")
setPageReady(mountPage("producers", qs, location.search).catch(reportError))
