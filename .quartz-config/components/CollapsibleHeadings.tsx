import { QuartzComponent, QuartzComponentConstructor } from "../types"

const script = `
(() => {
  const headingLevel = (el) => {
    const m = /(?:^|\\s)el-h([1-6])(?:\\s|$)/.exec(el.className)
    return m ? Number(m[1]) : 0
  }

  // Re-derive what's hidden from which headings are folded, so a folded
  // subsection stays folded when its parent section is unfolded.
  const refresh = (container) => {
    let foldedAt = Infinity
    for (const block of container.children) {
      const level = headingLevel(block)
      if (level && level <= foldedAt) foldedAt = Infinity
      const hidden = foldedAt !== Infinity
      block.classList.toggle("heading-collapsed", hidden)
      if (level && !hidden && block.classList.contains("is-collapsed")) foldedAt = level
    }
  }

  document.addEventListener("click", (e) => {
    // A list item's sublist is nested inside it, so CSS can hide it directly.
    const listIndicator = e.target.closest?.(".list-collapse-indicator")
    if (listIndicator) {
      const item = listIndicator.closest("li")
      if (!item) return
      e.preventDefault()
      item.classList.toggle("is-collapsed")
      return
    }

    const indicator = e.target.closest?.(".heading-collapse-indicator")
    if (!indicator) return
    const block = indicator.closest("[class*='el-h']")
    if (!block || !headingLevel(block)) return
    e.preventDefault()
    block.classList.toggle("is-collapsed")
    refresh(block.parentElement)
  })

  // Following a link (from e.g. the table of contents) into a folded section unfolds it.
  const reveal = () => {
    const id = decodeURIComponent(location.hash.slice(1))
    const target = id && document.getElementById(id)
    if (!target) return
    for (let item = target.parentElement?.closest("li.is-collapsed"); item; item = item.parentElement?.closest("li.is-collapsed")) {
      item.classList.remove("is-collapsed")
    }
    const block = target.closest(".heading-collapsed")
    if (!block) return
    let level = headingLevel(block) || 7
    for (let prev = block.previousElementSibling; prev && level > 1; prev = prev.previousElementSibling) {
      const l = headingLevel(prev)
      if (l && l < level) {
        prev.classList.remove("is-collapsed")
        level = l
      }
    }
    refresh(block.parentElement)
    target.scrollIntoView()
  }
  window.addEventListener("hashchange", reveal)
  reveal()
})()
`

export default (() => {
  const CollapsibleHeadings: QuartzComponent = () => null
  CollapsibleHeadings.afterDOMLoaded = script
  return CollapsibleHeadings
}) satisfies QuartzComponentConstructor
