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
root.setAttribute("data-theme", saved)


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

// Touch feedback for links and buttons, including dynamically rendered cards.
(() => {
  let target = null, pointer = null, timer;
  const clear = () => {
    clearTimeout(timer);
    target?.classList.remove('vocalog-touch-outline');
    target = null;
    pointer = null;
  };
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || !e.isPrimary) return;
    clear();
    target = e.target.closest?.('a[href], button:not(:disabled)');
    if (!target) return;
    pointer = e.pointerId;
    target.classList.add('vocalog-touch-outline');
  }, {passive:true});
  document.addEventListener('pointerup', e => {
    if (e.pointerId === pointer) timer = setTimeout(clear, 180);
  }, {passive:true});
  document.addEventListener('pointercancel', e => {
    if (e.pointerId === pointer) clear();
  }, {passive:true});
  window.addEventListener('pagehide', clear);
})();
