# M1 — Any folder is a book; one render pipeline

## Why

The goal is "point at a folder of Markdown design docs + SVG and read it". Today a
folder without `book.json` is rejected, titles come from filenames, links between
`.md` files are not rewritten, and there are no heading anchors or SVG handling. The
EPUB and the future site each need the same rendering. If each has its own renderer,
the two outputs will drift apart.

## What changes

- **Zero-config loading**: `book.json` is optional. Defaults are derived from the folder
  (title from `README.md`/`index.md` H1 or the folder name). Ordering: numeric prefix →
  `README`/`index` first → alphabetical. Folders become nav sections. `.booksmithignore`
  and default ignores apply (`node_modules`, `.git`, `dist`, `.booksmith`).
- **Navigation model**: `book.nav` is a tree of `{ id, title, path, children, headings[] }`,
  built from the files and their headings. An optional `SUMMARY.md` (GitBook style)
  overrides the order and nesting.
- **Render pipeline** (`src/render/`): unified + remark-parse + remark-gfm +
  remark-frontmatter → rehype. It adds stable heading ids (`rehype-slug`), rewrites
  `foo.md#x` to the target output's route, resolves image/SVG paths, and supports
  inline SVG embedding via `![](x.svg){inline}` or a `svg: inline` front-matter option.
  Optional fenced ` ```mermaid ` is rendered to SVG at build time. Output is
  sanitised (`rehype-sanitize` with an SVG-aware schema).
- **Link check**: the pipeline reports broken internal links and missing assets as
  `validate` issues.
- `booksmith build <folder> [--epub out.epub] [--site dist/]` becomes the main command;
  `export` stays as an alias for `--epub`.
- The EPUB exporter switches to the render pipeline.

## Impact

- Capabilities: `book-loading` (ADDED), `render-pipeline` (ADDED), `epub-export`
  (MODIFIED), `cli` (ADDED `build`)
- New dependencies: `unified`, `remark-*`, `rehype-*`, `hast-util-*`; optional
  `@mermaid-js/mermaid-cli` (peer, only when mermaid blocks are present)

## Success measure

`booksmith build ./docs --epub /tmp/docs.epub` succeeds on this repo's `docs/` folder
with no `book.json`, passes epubcheck, and reports 0 broken links. A fixture with
cross-links + SVG renders identically (same HAST) for the EPUB and site targets,
apart from the route rewrites.
