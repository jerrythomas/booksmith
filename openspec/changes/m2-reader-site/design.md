# M2 design

## Build output

```
dist/
  index.html                      landing = root README or first page
  <route>/index.html              one per content item (prerendered article + shell)
  assets/...                      copied from book assets (paths preserved)
  _booksmith/nav.json             NavNode[] (routes, titles, headings)
  _booksmith/search-index.json    MiniSearch serialised index
  _booksmith/viewer.{js,css}      client bundle
```

Pages are fully readable without JS. JS adds search, TOC state, the theme toggle,
the SVG lightbox, and (in serve mode) live reload plus the M3/M4 panels.

## Search documents

One document per heading section: `{ id: "<contentId>#<headingId>", route, page, section,
text, svgText }`. Boosts: section ×3, page ×2. Fuzzy 0.2, prefix on. The snippet is
taken from `text` around the first match.

## Serve

```
src/serve/server.js   createServer({ root, port, host }) -> { url, close }
src/serve/watch.js    chokidar on root (ignores as in loader) -> debounced 100 ms batch
src/serve/build.js    incremental: content change -> re-render that page + nav if title/headings changed
                      asset change -> copy; add/remove -> full nav rebuild
GET  /_booksmith/events     SSE: { type: 'reload', routes: [...] } | { type: 'nav' }
```

Later milestones add routes under `/_booksmith/api/*` (M3, M4). The server keeps the
`Book` in memory and exposes it to those APIs.

## Security

Loopback bind by default. With `--host 0.0.0.0` a warning is printed, and the M3/M4
write APIs stay disabled unless `--allow-remote-edits` is given. Static file serving is
confined to the book root and dist (path traversal tests).
