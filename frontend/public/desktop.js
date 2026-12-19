// Give the entire lesson one coordinate space, including SVG and pointer hit tests.
// Narrow windows keep the reader's native responsive layout.
const frame = document.querySelector('iframe')
function fit() {
  const width = window.innerWidth, height = window.innerHeight
  if (!width || !height) return
  const factor = width >= 970 && width > height
    ? Math.min(width / 1706, Math.max(width / 1840, height / 900))
    : 1
  frame.style.width = Math.ceil(width / factor) + 'px'
  frame.style.height = Math.ceil(height / factor) + 'px'
  frame.style.transform = 'scale(' + factor + ')'
}
addEventListener('resize', fit)
fit()

frame.addEventListener('load', () => {
  const child = frame.contentWindow
  function sync() {
    document.title = child.document.title || 'Teaching Agent'
    const url = location.pathname + child.location.search + child.location.hash
    if (url !== location.pathname + location.search + location.hash)
      history.replaceState(null, '', url)
  }
  sync()
  if (document.activeElement === document.body) child.focus()
  child.navigation?.addEventListener('currententrychange', sync)
  child.addEventListener('hashchange', sync)
  child.addEventListener('popstate', sync)
  new MutationObserver(sync).observe(child.document.head, { childList:true, subtree:true, characterData:true })
})
frame.src = '/' + location.search + location.hash
