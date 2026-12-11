const root = document.documentElement
const key = "vocalog-theme"

function setIcon() {
  const btn = document.getElementById("themeToggle")
  if (!btn) return
  const theme = root.getAttribute("data-theme") || "light"
  btn.textContent = theme === "dark" ? "🩷" : "💜"
  btn.setAttribute("aria-label", theme === "dark" ? "ライトモードに切り替え" : "ダークモードに切り替え")
}

function applyTheme(t){
  root.setAttribute("data-theme", t)
  try { localStorage.setItem(key, t) } catch {}
  setIcon()
}

let saved = "light"
try { saved = localStorage.getItem(key) || saved } catch {}
root.setAttribute("data-theme", saved === "dark" ? "dark" : "light")
setIcon()


document.addEventListener("click", (e)=>{
  if(e.target && e.target.id === "themeToggle"){
    const now = root.getAttribute("data-theme") || "light"
    applyTheme(now === "dark" ? "light" : "dark")
  }
})

// Warm navigation documents without delaying the current page or intercepting links.
const warmed = new Set()
function warmPage(anchor) {
  if (!anchor || navigator.connection?.saveData || /(^|-)2g$/.test(navigator.connection?.effectiveType || '')) return
  const url = new URL(anchor.href, location.href)
  if (url.origin !== location.origin || url.href === location.href || warmed.has(url.href)) return
  warmed.add(url.href)
  const link = document.createElement('link')
  link.rel = 'prefetch'
  link.href = url.href
  document.head.append(link)
}
for (const event of ['pointerover', 'pointerdown', 'focusin']) {
  document.addEventListener(event, e => warmPage(e.target.closest?.('.nav a, .brand')), {passive:true})
}
window.addEventListener('load', () => {
  const schedule = window.requestIdleCallback || (fn => setTimeout(fn, 300))
  const links = [...document.querySelectorAll('.nav a:not([aria-current="page"])')]
  function next() {
    if (links.length) { warmPage(links.shift()); if (links.length) setTimeout(() => schedule(next), 350) }
  }
  schedule(next)
}, {once:true})
