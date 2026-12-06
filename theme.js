const root = document.documentElement
const key = "vocalog-theme"

function setIcon() {
  const btn = document.getElementById("themeToggle")
  if (!btn) return
  const theme = root.getAttribute("data-theme") || "light"
  btn.textContent = theme === "dark" ? "❤️" : "💜"
  btn.setAttribute("aria-label", theme === "dark" ? "ライトモードに切り替え" : "ダークモードに切り替え")
}

function applyTheme(t){
  root.setAttribute("data-theme", t)
  try { localStorage.setItem(key, t) } catch {}
  setIcon()
}

document.addEventListener("DOMContentLoaded", () => {
  let saved = "light"
  try { saved = localStorage.getItem(key) || saved } catch {}
  root.setAttribute("data-theme", saved)
  setIcon()
})

document.addEventListener("click", (e)=>{
  if(e.target && e.target.id === "themeToggle"){
    const now = root.getAttribute("data-theme") || "light"
    applyTheme(now === "dark" ? "light" : "dark")
  }
})

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("select").forEach((sel) => {
    if (sel.closest(".selectWrap")) return;

    const wrap = document.createElement("div");
    wrap.className = "selectWrap";

    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
  });
});
