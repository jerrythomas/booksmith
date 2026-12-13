# Booksmith

Booksmith turns a folder of Markdown files into an EPUB, and is growing into a reader and review
workbench for Markdown + SVG documents (design docs, books, stories). See the
[roadmap](docs/roadmap.md) for where it is heading.

## Quick start

```bash
# Install
bun add -g booksmith

# Turn any folder of Markdown (+ SVG) into an EPUB and a reading site; broken links are warnings
booksmith build ./docs --epub ./docs.epub --site ./site

# Read it in the browser while you write: rebuilds and reloads as files change
booksmith serve ./docs

# Check a folder for problems: broken links and images, missing titles or cover
booksmith validate --source ./docs

# Start a new book project (writes book.json, which is optional)
booksmith init --folder my-book
```

## Commands

```bash
booksmith build [dir] --epub <file> --site <dir>   # build a folder (default .) into an EPUB and/or site
booksmith serve [dir] [--port 4321] [--poll] [--author <name>]  # live preview on 127.0.0.1, reloads on save
booksmith validate --source <dir>                  # broken links/images, missing titles or cover
booksmith review export [dir] [--status open] [--format md|json] [--output <file>]  # review packet
booksmith review list [dir]                        # annotations, their status and orphans
booksmith ai "<instruction>" [--folder <dir>] [--review-packet <file>] [--yes] [--git]  # Muse drafts edits (MUSE_API_KEY)
booksmith changes list [dir]                       # drafted and saved changesets
booksmith changes show <id> [dir]                  # a changeset's edits and decisions
booksmith changes undo <id> [dir]                  # restore the files a saved changeset changed
booksmith init --folder <dir>                      # new book project with book.json
booksmith export --source <dir> --output <file>    # older form of build (format from extension or --format)
booksmith clean --source <dir> [--output <dir>]    # trim metadata, tidy blank lines (unchanged files untouched)
booksmith import --source <file.epub> --output <dir> [--force] [--styles]  # EPUB 2/3 to a Markdown folder
booksmith formats                                  # list import and export formats
```

`serve` reacts to the operating system's file events, which usually arrive within a second (on
macOS occasionally several). Add `--poll` to check for changes on a timer instead: it reloads
within a second every time, and it also works where file events are unavailable, such as network
drives, containers and sandboxes.

Every command exits with code 1 and prints `Error: <message>` to stderr when it fails.

## Book folder layout

```
my-book/
├── book.json            # { "metadata": { "title": "...", "author": "...", "cover": "cover.png" } }
├── contents/
│   ├── 01-preface.md
│   ├── 02-introduction.md
│   └── 03-chapters/
│       ├── 01-chapter-1.md
│       └── 02-chapter-2.md
├── style.css            # any other file is packaged as an asset
└── cover.png
```

Files are ordered by their numeric prefix. `book.json` is optional: without it the book title is
the first heading of the root `README.md`, or the folder name. Each chapter's title is its front
matter `title`, else its first `#` heading, else its file name (`03-chapter-one.md` → "Chapter one").
Each folder's `README.md` or `index.md` comes first. Dotfiles, `node_modules`, `dist` and any
pattern in a `.booksmithignore` file (gitignore syntax) are skipped.
A GitBook-style `SUMMARY.md` at the root, if present, sets the order and nesting instead; files
it does not list are added under "Other" and reported by `booksmith validate`.

### Using the book's own stylesheets

List stylesheets in `book.json` to style the book with them; by default only Booksmith's styles
are used:

```json
{ "metadata": { "title": "..." }, "config": { "styles": ["assets/Styles/main.css"] } }
```

The EPUB links them from every page. The reading site applies them to the page text only: rules
for `body` style the text, never the header or side panels, font and image urls are pointed at
the book's files, and anything loaded from another website (and `@import`) is dropped.
`booksmith import --styles` fills the list with the EPUB's own stylesheets. Imported pages are
Markdown, so rules that target publisher classes (`.calibre3`) match nothing; rules for elements
(`p`, `h1`, `blockquote`) and `@font-face` fonts carry over. `booksmith validate` and `build`
warn about listed files that are not stylesheets in the book, or that cannot be parsed.

### Figures, charts and tables

Charts are written as JSON in a ` ```chart ` block and drawn by Booksmith at build time as plain
SVG (with [`@rokkit/chart`](https://www.npmjs.com/package/@rokkit/chart)), so they look the same
on the reading site and in every e-reader, and their axes and labels follow the reading theme:

````markdown
```chart {#fig:ships}
{ "caption": "Ships calling each month", "data": "data/monthly.csv",
  "x": "month", "y": "ships", "geoms": [{ "type": "bar" }] }
```
````

- The JSON is a Rokkit chart spec — `x`, `y`, `color` / `fill`, `geoms` (`bar`, `line`, `area`,
  `point`, `box`, `heatmap`, `arc` for pies with `"props": { "theta": "share" }`, `radar`, …),
  `stack`, `facet: { "by": "region", "cols": 3 }` for small multiples — plus `caption`, `width`,
  `height` and `data`: a list of rows, or a CSV or JSON file of the book. A CSV column is numeric
  when every value in it is a number (codes like `06` stay text). Heatmap axes need category
  labels (`6 am`, not `06`).
- A chart that cannot be drawn shows its caption and data as a table, and `booksmith validate`
  says why; the build carries on.

Pictures, charts and diagrams become **numbered figures** when given an id, and tables when a
caption line precedes them; `@fig:` and `@tbl:` refer to them from anywhere in the book:

```markdown
![Map of the harbour](art/harbour.svg){#fig:map}

Table: Plans for next year {#tbl:plans}

| Project | Cost |
| ------- | ---: |

As @fig:map shows, the plans (@tbl:plans) start with the east pier.
```

Numbers run per chapter (`Figure 2.1`, `Table 3.1`); a ` ```mermaid {#fig:flow caption="…"}`
diagram is numbered too. Images without an id stay plain images. References to an id that does
not exist are reported as broken links. [examples/report](examples/report) has ten charts,
figures, tables and references.

### Reading options

Every page of the reading site has a **Reading** button with settings that are remembered for
each reader and applied before the page appears:

- **Theme**: Light, Sepia (warm paper, brown ink) or Dark.
- **Layout**: Scroll; One page; or Two pages, an open-book spread on wide screens that falls back
  to one page where two do not fit. In the page layouts, ← → / PageUp PageDown / Space turn pages,
  as do clicks on the outer edges of the page and the buttons below it; turning past the last
  page opens the next chapter. Links to a section, search results and the outline turn to the
  right page, and the contents and outline open from a **Contents** button.
- **Text**: five sizes, three line widths, and a serif or sans face.

A book can choose the defaults its readers start with; a reader's own choices win:

```json
{
  "metadata": { "title": "..." },
  "config": { "reading": { "theme": "sepia", "face": "serif", "layout": "spread" } }
}
```

The EPUB is unaffected: e-readers offer their own themes, sizes and pages.

### Emaki stories

A page with `layout: emaki` in its front matter is told as one horizontal picture scroll
(絵巻, emaki): a row of scenes, each with its own background art.

```text
---
layout: emaki
---

::::scene{#dawn bg=art/dawn.svg width=1.5 transition=fade}

## Dawn

The keeper lights the last lantern.

:::layer{x=.6 y=.15 depth=.5}
![A heron](art/heron.svg)
:::

:::choice[Which way?]

- [Cross the bridge](#castle)
- [[river]]
:::
::::
```

- `scene`: `#id`, `bg` (an SVG or image of the book, inlined when SVG), `width` (multiples of the
  screen, default 1), `transition` (`fade`, `parallax` or `none`). A scene that holds other
  blocks opens with four colons.
- `layer`: a picture or text placed at `x`, `y` (fractions of the scene) that drifts at `depth`
  (0–1) as the story scrolls.
- `choice`: links (shown as buttons) to other scenes, for branching stories; `[[scene-id]]` is a
  link to a scene anywhere on the page.
- `data-reveal="fade|rise|zoom"` on an element of a scene's SVG makes it appear as the scene
  scrolls into view.

On the reading site the wheel scrolls sideways, ← → and PageUp/PageDown step one scene, a strip
of thumbnails jumps to any scene, and the address keeps the current scene (`#dawn`). Readers who
ask their system for reduced motion get no animation or parallax. In the EPUB each scene is a
page of its own, in order, and choices are ordinary links. Directives are only read on emaki
pages, so `:::` in other pages stays text. [examples/emaki-story](examples/emaki-story) is a
complete ten-scene story.

In the EPUB the motion is CSS only and plays when a scene's page opens: marked art, chart marks,
fading scenes and layers animate in readers that play CSS animation (Apple Books among them), and
every other reader — or one set to reduce motion — shows each scene complete. No script is added.

**Stories as JSON.** A page can name a story file instead of writing directives; it is checked
against [`src/assets/emaki.schema.json`](src/assets/emaki.schema.json) and drawn exactly as the same
story written with directives:

```markdown
---
title: A Year at the Port of Calder
emaki: story.json
---
```

```json
{
  "scenes": [
    {
      "id": "morning",
      "bg": "art/harbour.svg",
      "transition": "fade",
      "text": "# A Year at Calder"
    },
    {
      "id": "ships",
      "text": "## Ships",
      "chart": {
        "caption": "Ships per month",
        "data": "data/monthly.csv",
        "x": "month",
        "y": "ships",
        "geoms": [{ "type": "bar" }]
      },
      "layers": [{ "x": 0.6, "y": 0.1, "image": "art/heron.svg", "alt": "A heron" }],
      "choices": { "prompt": "Where now?", "options": [{ "label": "Back", "to": "morning" }] }
    }
  ]
}
```

`text` is Markdown, `chart` is a chart as above (also allowed in a layer). A chart in a story
builds up bar by bar as its scene arrives. `booksmith validate` names any problem by its path
(`scenes[1].layers[0].x must be a number from 0 to 1`). [examples/data-story](examples/data-story)
is a JSON story with chart scenes.

SVG images can be inlined with `![Caption](diagram.svg){inline}` (or `svg: inline` in front matter).
Fenced ` ```mermaid ` blocks are rendered to SVG when the Mermaid CLI (`mmdc`, with its headless
Chrome) is installed; otherwise they stay as code and a warning is reported. All HTML and SVG is
sanitised.

## Library API

```javascript
import { loadBook, exportBook, validateBook } from 'booksmith'

const book = await loadBook('./my-book')
const { isValid, issues, warnings } = validateBook(book)
await exportBook(book, './my-book.epub', { format: 'epub' })
```

`runCLI(argv)` is also exported to run the command line in-process; it resolves to the exit code.

## Status

| Feature                                                                 | State                                                      |
| ----------------------------------------------------------------------- | ---------------------------------------------------------- |
| `build` any Markdown folder (book.json optional) to EPUB 3              | ✅ working; epubcheck-clean, including this repo's `docs/` |
| Navigation from folders or `SUMMARY.md`; heading anchors; link checking | ✅ working                                                 |
| Inline SVG, Mermaid (with `mmdc`), sanitised HTML                       | ✅ working                                                 |
| `init`, `validate`, `formats`, `clean` (lossless), `export`             | ✅ working                                                 |
| `import` from EPUB 2/3: TOC layout, Markdown, links, assets, metadata   | ✅ working (M6)                                            |
| Reader site: TOC, search, deep links, themes, diagram zoom, live reload | ✅ working (M2)                                            |
| Review annotations in `serve`, `review export` / `review list`          | ✅ working (M3)                                            |
| AI editing with Muse: `serve` chat, `booksmith ai`, reviewed changesets | ✅ working (M4); needs `MUSE_API_KEY`                      |
| Emaki stories: horizontal scenes, layers, choices; one EPUB page each   | ✅ working (M5)                                            |
| Emaki from JSON, chart scenes, CSS-only motion in the EPUB              | ✅ working (M9)                                            |
| Reading options: light/sepia/dark, scroll / page / spread, text, TOC    | ✅ working (M7)                                            |
| JSON charts as static SVG, numbered figures and tables, `@fig:` refs    | ✅ working (M8)                                            |

Milestones are described in [docs/roadmap.md](docs/roadmap.md) and specified as OpenSpec changes
under [openspec/changes](openspec/changes).

## Development

```bash
bun install
bun run test:ci   # vitest, including an epubcheck run (needs Java 11+)
bun run lint
```

## License

MIT
