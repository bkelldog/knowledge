// Replaces Quartz's quartz.ts at build time (see .github/workflows and dev.mjs).
//
// Adds the custom components in .quartz-config/components/ to every page
// (a home link and the site title at the top of the left sidebar, and the
// homepage-style footer, and the script that folds headings), forces the
// titles of selected pages, and draws
// ```plot blocks with Quick Plot (quick-plot/, copied from the Obsidian plugin)
// and ```schematic blocks, KiCad schematics, with Quick Schematic (quick-schematic/).
//
// Quartz builds the page layout from quartz.config.yaml inside loadQuartzConfig()
// and hands it to its page dispatcher; the `layout` export below is not read
// back. So the layout is amended here and the dispatcher rebuilt with it.
import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"
import { PageTypeDispatcher } from "./quartz/plugins/pageTypes/dispatcher"
import { FullPageLayout } from "./quartz/cfg"
import HomeLink from "./quartz/components/custom/HomeLink"
import SiteFooter from "./quartz/components/custom/SiteFooter"
import SiteTitle from "./quartz/components/custom/SiteTitle"
import CollapsibleHeadings from "./quartz/components/custom/CollapsibleHeadings"
import { remarkQuickPlot } from "./quick-plot/remark.ts"
import { remarkQuickSchematic } from "./quick-schematic/remark.ts"

const homeLink = HomeLink({ href: "https://willkelly.dev/", text: "Home", menuText: "willkelly.dev" })
const siteTitle = SiteTitle()
const collapsibleHeadings = CollapsibleHeadings()

const siteFooter = SiteFooter({
  quote: [
    "Un phare ironique, infernal",
    "Flambeau des grâces sataniques,",
    "Soulagement et gloire uniques,",
    "— La conscience dans le Mal!",
  ],
  quoteLang: "fr",
  links: {
    home: "https://willkelly.dev/",
    github: "https://github.com/bkelldog",
    contact: "https://willkelly.dev/about/#contact-anchor",
  },
})

// Titles that always win over frontmatter and file names, keyed by page slug.
const forcedTitles: Record<string, string> = {
  index: "Knowledge Base",
}

// Page-type layouts only override the slots they define, so leave undefined
// slots alone and let them fall back to the defaults.
function addCustomComponents(layout: Partial<FullPageLayout>) {
  if (layout.left) layout.left = [homeLink, siteTitle, ...layout.left]
  if (layout.footer) layout.footer = [siteFooter, collapsibleHeadings]
}

const config = await loadQuartzConfig()

// Runs after note-properties, which sets the title from frontmatter or the file name.
config.plugins.transformers.push({
  name: "ForcedTitles",
  markdownPlugins: () => [
    () => (_tree, file) => {
      const title = forcedTitles[file.data.slug ?? ""]
      if (title) file.data.frontmatter = { ...file.data.frontmatter, title }
    },
  ],
})

// Draws ```plot blocks as SVG. And does so first, so no other plugins see those blocks as code.
config.plugins.transformers.unshift({
  name: "QuickPlot",
  markdownPlugins: () => [remarkQuickPlot],
})

// Draws ```schematic blocks as SVG.
config.plugins.transformers.unshift({
  name: "QuickSchematic",
  markdownPlugins: () => [remarkQuickSchematic],
})

export const layout = await loadQuartzLayout()
addCustomComponents(layout.defaults)
Object.values(layout.byPageType).forEach(addCustomComponents)

const dispatcher = config.plugins.emitters.findIndex((e) => e.name === "PageTypeDispatcher")
if (dispatcher === -1) {
  throw new Error("quartz.ts: PageTypeDispatcher not found. Quartz internals changed; see .quartz-config/quartz.ts")
}
config.plugins.emitters[dispatcher] = PageTypeDispatcher({
  defaults: layout.defaults,
  byPageType: layout.byPageType,
})

export default config
