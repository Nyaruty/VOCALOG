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

if (typeof window.matchMedia === "function") {
  const desktop = window.matchMedia("(min-width:900px) and (hover:hover) and (pointer:fine)")
  let menu, control, rows, active
  function closeOptions(restore = false) {
    if (!menu) return
    const previous = control
    previous.classList.remove("vocalogSelectOpen")
    menu.remove()
    menu = control = rows = null
    if (restore) previous.focus({preventScroll:true})
  }
  function highlight(index) {
    active = index
    rows.forEach((row, i) => row.setAttribute("aria-selected", String(i === active)))
    menu.setAttribute("aria-activedescendant", rows[active].id)
    rows[active].scrollIntoView({block:"nearest"})
  }
  function choose(index) {
    const select = control
    const changed = select.selectedIndex !== index
    select.selectedIndex = index
    closeOptions(true)
    if (changed) {
      select.dispatchEvent(new Event("input", {bubbles:true}))
      select.dispatchEvent(new Event("change", {bubbles:true}))
    }
  }
  function openOptions(select) {
    closeOptions()
    if (!select.options.length) return
    control = select
    select.classList.add("vocalogSelectOpen")
    const rect = select.getBoundingClientRect()
    const font = getComputedStyle(select)
    menu = document.createElement("div")
    menu.className = "vocalogOptionMenu"
    menu.setAttribute("role", "listbox")
    menu.setAttribute("aria-label", select.getAttribute("aria-label") || "選択肢")
    menu.tabIndex = -1
    Object.assign(menu.style, {left:rect.left+"px", width:rect.width+"px", fontFamily:font.fontFamily, fontSize:font.fontSize, fontWeight:font.fontWeight, fontStyle:font.fontStyle})
    const below = window.innerHeight - rect.bottom
    const above = rect.top
    const down = below >= Math.min(select.options.length * 30 + 2, 240) || below >= above
    menu.style.maxHeight = Math.max(0, (down ? below : above) - 4)+"px"
    if (down) menu.style.top = rect.bottom+"px"
    else menu.style.bottom = (window.innerHeight-rect.top)+"px"
    rows = Array.from(select.options, (option, i) => {
      const row = document.createElement("div")
      row.id = "vocalog-option-"+i
      row.setAttribute("role", "option")
      row.textContent = option.textContent
      row.addEventListener("pointermove", () => highlight(i))
      row.addEventListener("click", () => choose(i))
      menu.append(row)
      return row
    })
    document.body.append(menu)
    menu.focus({preventScroll:true})
    highlight(Math.max(0,select.selectedIndex))
    menu.addEventListener("keydown", e => {
      let next = active
      if (e.key === "ArrowDown") next = Math.min(rows.length-1,active+1)
      else if (e.key === "ArrowUp") next = Math.max(0,active-1)
      else if (e.key === "Home") next = 0
      else if (e.key === "End") next = rows.length-1
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(active); return }
      else if (e.key === "Escape" || e.key === "Tab") { if(e.key === "Escape") e.preventDefault(); closeOptions(true); return }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const found = rows.findIndex(row => row.textContent.toLowerCase().startsWith(e.key.toLowerCase()))
        if (found >= 0) next = found
      } else return
      e.preventDefault()
      highlight(next)
    })
  }
  document.addEventListener("pointerdown", e => {
    if (menu && menu.contains(e.target)) return
    const select = e.target.closest?.(".selectWrap select")
    if (!desktop.matches || !select || select.disabled || select.multiple || e.button !== 0) { closeOptions(); return }
    e.preventDefault()
    if (control === select) closeOptions(true)
    else openOptions(select)
  })
  document.addEventListener("keydown", e => {
    if (!desktop.matches || !e.target.matches?.(".selectWrap select") || e.target.disabled) return
    if (["Enter", " ", "F4"].includes(e.key) || (e.altKey && e.key === "ArrowDown")) {
      e.preventDefault()
      openOptions(e.target)
    }
  })
  window.addEventListener("resize", () => closeOptions(true))
  window.addEventListener("scroll", e => { if (menu && !menu.contains(e.target)) closeOptions() }, true)
}

if (typeof window.matchMedia === "function" && typeof MutationObserver === "function") {
  const touch = window.matchMedia("(hover:none) and (pointer:coarse)")
  const faces = new WeakMap()
  function updateSelect(select) {
    let label = faces.get(select)
    if (!label) {
      const wrap = select.closest(".selectWrap")
      if (!wrap || select.multiple || select.size > 1) return
      const face = document.createElement("span")
      face.className = "vocalogSelectFace"
      face.setAttribute("aria-hidden", "true")
      const font = getComputedStyle(select)
      for (const name of ["fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight"]) {
        face.style[name] = font[name]
      }
      label = document.createElement("span")
      face.append(label)
      wrap.append(face)
      faces.set(select, label)
      wrap.classList.add("vocalogMobileSelect")
    }
    const value = select.selectedOptions[0]?.label || ""
    if (label.textContent !== value) label.textContent = value
  }
  function syncSelects() {
    if (touch.matches) document.querySelectorAll(".selectWrap select").forEach(updateSelect)
  }
  function onSelectChange(event) {
    if (touch.matches && event.target.matches?.(".selectWrap select")) updateSelect(event.target)
  }
  document.addEventListener("input", onSelectChange)
  document.addEventListener("change", onSelectChange)
  const observer = new MutationObserver(syncSelects)
  function updateMode() {
    observer.disconnect()
    if (!touch.matches) return
    syncSelects()
    observer.observe(document.body, {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:["selected","label"]})
  }
  if (touch.addEventListener) touch.addEventListener("change", updateMode)
  else touch.addListener(updateMode)
  updateMode()
}
