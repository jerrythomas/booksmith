# Changelog

## Unreleased

### Breaking

- `booksmith import` writes every image, stylesheet and font under `assets/`, keeping the
  folders the EPUB used below it (`Images/map.png` → `assets/Images/map.png`). The cover in
  `book.json` and image references follow. Books imported earlier are not moved.

### Features

- Emaki stories from JSON: `emaki: story.json` in a page's front matter draws the story from a
  file checked against a published JSON Schema, exactly as the same story written with
  directives; problems are named by their path. Scenes and layers can hold charts, which build up
  mark by mark as their scene arrives.
- Motion in the EPUB, with no scripts: emaki pages animate their art, chart marks, fading scenes and
  layers with CSS when a page opens; readers without CSS animation, or set to reduce motion, show
  every scene complete. Checked in WebKit (Apple Books' engine).
- Charts from JSON: a ` ```chart ` block holds a chart spec (bars, lines, areas, points, box
  plots, heatmaps, pies, radars, stacked bars, small multiples) with inline data or a CSV / JSON
  file of the book, drawn at build time as plain SVG — the same picture on the reading site and in
  the EPUB, with axes and labels in the text colour of each reading theme. Charts that cannot be
  drawn fall back to their data table, and `validate` reports them.
- Numbered figures and tables, bookdown style: `![…](…){#fig:id}`, chart and Mermaid blocks with
  an id, and `Table: … {#tbl:id}` captions are numbered per chapter (`Figure 2.1`), and `@fig:id` /
  `@tbl:id` link to them from any page, on the site and in the EPUB.
- Reading options on the reading site: a Reading panel (replacing the dark-mode button) with
  Light, Sepia and Dark themes; Scroll, One page and Two pages layouts, where pages turn with the
  arrow keys, Space, page-edge clicks or buttons and a spread shows two pages side by side; five
  text sizes, three line widths and a serif face. Choices are remembered and applied before the
  page paints; `config.reading` in `book.json` sets a book's defaults. The contents list wraps
  long titles, marks the current page clearly and keeps it in view; in the page layouts it opens
  from a Contents button with the page outline.
- Emaki stories: a page with `layout: emaki` is told as one horizontal scroll of scenes
  (`:::scene{#id bg=art.svg width=2}`), with parallax layers, art that reveals as it scrolls in
  (`data-reveal`), and branching choices (`:::choice`, `[[scene-id]]`). The reading site steps
  through scenes with the wheel, ← → and PageUp/PageDown, keeps the scene in the address and
  shows a thumbnail strip; reduced motion turns all animation off. In the EPUB each scene is its
  own page. A ten-scene sample is in `examples/emaki-story`.
- A book can use its own stylesheets: list them in `book.json` as `config.styles`. The EPUB links
  them from every page; the reading site applies them to the page text only, rewriting font and
  image urls and dropping remote loads. `booksmith import --styles` lists the EPUB's stylesheets.

### Fixes and improvements

- Charts: labels that look like numbers (`06`, `2024`) are categories, so a heatmap of hours draws
  every cell (Rokkit 1.16.3); stacked small multiples are scaled to their stacked totals, so no
  bar is cut off above its panel.
- Small multiples are drawn by Rokkit's FacetPlot (Rokkit 1.16.4), with every chart option
  (`stack`, axes and the rest) reaching each panel; stacked panels stack, scaled to the tallest
  stack.
- EPUB: table column alignment is written as a style (`align` is not allowed in EPUB 3), and every
  asset, data files included, gets a valid media type — both made epubcheck fail before.
- Inline SVG keeps dashed lines (`stroke-dasharray` was dropped by the sanitiser).
- A book whose README has a front matter `title` but no heading takes that title rather than the
  folder name.

- The reading site's diagram lightbox and search are loaded when needed (search once the page is
  idle), making the script every page downloads before it comes alive about 23 KB smaller.
- Saving a book whose metadata changed (a chat edit, `clean`) no longer drops the other keys of
  `book.json`, such as `config`.
- The reading site shows a page's title as its heading when the page has no top-level heading
  of its own (imported chapters often title themselves with an image or a smaller heading).
- `booksmith import` no longer prints a stack trace for every stylesheet in the book it cannot
  parse.
- Real-world EPUBs import faster and more faithfully: Calibre's `<body id>` anchors, links with
  encoded commas or ampersands, links inside footnote markers and kept HTML tables, and link
  fragments with accented letters (PR #8).

## 1.0.0-next.5

Booksmith now turns any folder of Markdown and SVG into an EPUB and a browsable reading site,
with review notes, AI-assisted editing and a much more faithful EPUB import.

### Breaking

- `booksmith export` writes the EPUB to the `--output` path itself, not `<output>/<title>.epub`.
- The CLI exits non-zero on failure.
- `booksmith import` refuses a non-empty output folder unless `--force` is given.

### Books from any folder

- Load any folder of Markdown as a book. Titles come from front matter, the first heading or the
  file name; `SUMMARY.md` can define the navigation.
- `booksmith build <folder> --epub <file> --site <folder>`, through one shared renderer:
  internal links rewritten per target, images and inline SVG resolved, raw HTML and SVG
  sanitised, Mermaid diagrams rendered when the Mermaid CLI is installed.
- EPUB export produces valid EPUB 3 (checked with epubcheck).
- `validate` reports broken links and missing images. A cover must be inside the book folder.

### Reading site

- Static site built with Svelte 5 and Rokkit: table of contents, page outline marking the section
  being read, breadcrumb, previous/next, full-text search, diagram lightbox with zoom and pan,
  light/dark theme, print styles, narrow layout and a skip link.
- `booksmith serve`: live preview with incremental rebuilds and page reload, warning when bound
  beyond this machine.

### Review notes

- Annotate text, diagram elements and SVG images in the live preview; comments are stored
  append-only in the book folder and re-anchored after edits (or reported as orphaned).
- `booksmith review export` writes a packet for an AI or human reviewer (Markdown or JSON);
  `review list` shows annotations and their status. Sign with `--author`, `BOOKSMITH_AUTHOR` or
  git `user.name`.

### AI editing with Muse

- Chat in the live preview, or `booksmith ai "<instruction>"`, to have Muse (Meta's Model API)
  read the book and draft edits to Markdown and SVG. Needs `MUSE_API_KEY` (or `META_API_KEY`);
  chat is off without it, and content is sent only after you acknowledge the notice.
- Edits arrive as a changeset: preview the rendered pages, accept or reject each edit, then save
  atomically (optionally committing with `--git`). `booksmith changes list|show|undo`.
- Unsafe SVG (scripts, event handlers, `javascript:` links, `foreignObject` and the like) is
  refused, not rewritten. AI reads and writes are confined to the book folder.

### EPUB import

- Rebuilt as a pipeline: defensive archive reading (size caps, no escaping paths), table of
  contents from nav, NCX or spine, pages split along the contents, GitHub-flavoured Markdown with
  figures, footnotes and sanitised kept HTML, working links and assets, and the full metadata.
  An imported book exported again passes epubcheck.

### Fixes

- The published package includes the reading site's stylesheet.
- Comments on deleted text are no longer re-attached to similar neighbouring text.
- Books save losslessly; `adm-zip` upgraded to 0.6.1.
