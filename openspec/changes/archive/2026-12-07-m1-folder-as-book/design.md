# M1 design

## Modules

```
src/core/loader.js      loadFolder(root, opts) -> Book (book.json optional)
src/core/nav.js         buildNav(book) -> NavNode[] ; parseSummary(md) -> NavNode[]
src/render/pipeline.js  createRenderer({ target: 'epub'|'site', routeFor, assetUrl }) -> render(item) -> { html, hast, headings, links, assets }
src/render/links.js     rehype plugin: rewrite *.md links via routeFor(); collect broken links
src/render/svg.js       rehype plugin: inline or reference SVG; sanitize SVG subtree
src/render/mermaid.js   optional remark plugin; lazily imported
src/render/sanitize.js  schema = defaultSchema + svg elements/attrs - script/foreignObject/on*
```

## Book model additions

```js
/** @typedef {{ id: string, title: string, path?: string, route?: string,
 *              headings: {depth:number,id:string,text:string}[], children: NavNode[] }} NavNode */
book.source // absolute folder path (needed by exporters, serve, annotations)
book.nav // NavNode[]
content.id // stable id = path without extension, slash-separated ("03-chapters/01-intro")
```

`content.id` is the **join key** for annotations (M3) and changesets (M4). It must stay
stable for a given path.

## Title resolution (first hit wins)

1. front matter `title` 2. first `# H1` 3. filename without numeric prefix, humanised
   ("03-chapter-one" → "Chapter one")

## Ordering

1. `SUMMARY.md`, if present, is authoritative; files it does not list are appended under
   "Other" and a warning is raised
2. otherwise: `README.md`/`index.md` first in each folder → numeric prefix → natural sort

## Route mapping

- site: `03-chapters/01-intro.md` → `/03-chapters/01-intro/`; `README.md` → folder route
- epub: → `03-chapters/01-intro.xhtml`
  Link rewriting keeps `#fragment`. A fragment that matches no heading id is a broken link.

## Security

Markdown may contain raw HTML, and SVGs come from untrusted sources (including AI output
in M4). All output passes through `rehype-sanitize`. Scripts, event handlers,
`javascript:` URLs, `<foreignObject>`, and external `<use href>` are stripped. Tests use
known XSS SVG payloads.
