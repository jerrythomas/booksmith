# M2 — Reader site: build, serve, search

## Why

Reading design docs as an EPUB is awkward. The main way people will use Booksmith is a
web reader with a TOC tree, search, and deep links, which can be served live while
editing or built as a static site to share or host.

## What changes

- `booksmith build <folder> --site dist/` emits a static site: one prerendered page per
  content item, a shared shell (TOC sidebar, page outline, prev/next, breadcrumb),
  assets copied, and `search-index.json`.
- `booksmith serve <folder> [--port 4321] [--open]` serves the same site from memory,
  watches the folder (chokidar), rebuilds only the affected pages, and pushes reload
  events over SSE. It binds to `127.0.0.1` unless `--host` is given.
- Search: the index is built at build time (MiniSearch). It covers title, headings,
  body text and inline-SVG `<text>`, at section granularity, so a hit opens the exact
  heading. Shortcut `/` or `mod+k` opens it.
- Reader UX: collapsible TOC that tracks the current section, page outline,
  light/dark theme, print styles, readable at 400 px, keyboard navigation.
  SVG diagrams can be zoomed and panned in a lightbox.
- The viewer is a client bundle shipped inside the package (prebuilt at publish time),
  so users need no frontend toolchain.

## Impact

- Capabilities: `reader-site` (ADDED), `search` (ADDED), `cli` (ADDED `serve`, `build --site`)
- New runtime deps: `minisearch` (index built at build time, also bundled into the viewer),
  `chokidar` (serve); static files served with `node:http` and a small confined handler
- Viewer: Svelte 5 + Rokkit (decided 2026-12-07). Source in `viewer/`, prebuilt by
  `build:viewer` into `src/assets/viewer/`; Svelte, Rokkit, Vite and UnoCSS are build-time
  (dev) dependencies only, so users need no frontend toolchain

## Success measure

On the M1 design-docs fixture and on this repo's `docs/`: 10 seeded queries each return
the expected section first; the page is reloaded < 1 s after a file save; Lighthouse
accessibility ≥ 95; no horizontal scroll at 400 px.
