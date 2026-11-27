// On desktop the link sits at the top of the left sidebar. On mobile the
// header has no room for it, so a copy labelled `menuText` is put at the top
// of the explorer's menu panel instead, and CSS shows whichever one fits the
// screen.
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "../types"
import { classNames } from "../../util/lang"

interface Options {
  href: string
  text: string
  // Label for the mobile menu
  menuText: string
}

const defaultOptions: Options = {
  href: "/",
  text: "Home",
  menuText: "Home",
}

const script = `
(() => {
  const link = document.querySelector(".home-link[data-menu-text]")
  if (!link) return
  for (const panel of document.querySelectorAll(".explorer .explorer-content")) {
    if (panel.querySelector(".menu-home-link")) continue
    const copy = document.createElement("a")
    copy.className = "menu-home-link"
    copy.href = link.href
    copy.innerHTML = '<span aria-hidden="true">\\u2190</span> '
    copy.append(link.dataset.menuText)
    panel.prepend(copy)
  }
})()
`

export default ((userOpts?: Partial<Options>) => {
  const { href, text, menuText } = { ...defaultOptions, ...userOpts }

  const HomeLink: QuartzComponent = ({ displayClass }: QuartzComponentProps) => (
    <a class={classNames(displayClass, "home-link")} href={href} data-menu-text={menuText}>
      <span aria-hidden="true">{"←"}</span> {text}
    </a>
  )
  HomeLink.afterDOMLoaded = script

  return HomeLink
}) satisfies QuartzComponentConstructor<Partial<Options>>
