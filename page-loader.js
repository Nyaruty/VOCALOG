
(() => {
  const loader = document.currentScript
  const page = loader.dataset.page
  if (!page) return
  const addScript = (path, type) => {
    const script = document.createElement("script")
    script.src = new URL(path, loader.src).href
    if (type) script.type = type
    script.dataset.page = page
    return new Promise((resolve, reject) => {
      script.onload = resolve
      script.onerror = () => reject(new Error("Unable to load " + path))
      document.head.append(script)
    })
  }
  async function start() {
    if (location.protocol === "file:") {
      await addScript("assets/catalog-data.js")
      await addScript("assets/offline.js")
      return
    }
    await addScript(page + ".js", "module")
  }
  start().catch(error => {
    const target = document.getElementById("content") || document.getElementById("list") || document.querySelector("main")
    if (target) target.textContent = location.protocol === "file:"
      ? "VOCALOGのファイルを読み込めません。ZIPをすべて展開し、展開先の index.html を開いてください。"
      : "ページを読み込めませんでした。再読み込みしてください。"
    console.error(error)
  })
})()
