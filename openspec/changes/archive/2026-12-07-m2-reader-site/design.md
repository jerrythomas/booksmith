# M2 design

## Build output

```
dist/
  index.html                      landing = root README or first page
  <route>/index.html              one per content item (prerendered article + shell)
  assets/...                      copied from book assets (paths preserved)
  _booksmith/nav.json             NavNode[] (routes, titles, headings)
  _booksmith/search-index.json    MiniSearch serialised index
  _booksmith/viewer.{js,css}      client bundle (copied from src/assets/viewer/)
```

Pages are fully readable without JS. JS adds search, TOC state, the theme toggle,
the SVG lightbox, and (in serve mode) live reload plus the M3/M4 panels.

## Viewer: Svelte 5 + Rokkit

Decided 2026-12-07 (roadmap §5.1).

```
viewer/
  Shell.svelte          header, TOC, page outline, breadcrumb, prev/next, article
  Toc.svelte            Rokkit Tree over book.nav; every entry is an <a href>
  Search.svelte         search dialog over MiniSearch results; opened via Rokkit commands
  entry-server.js       render(props) via svelte/server -> { head, body }
  entry-client.js       hydrate(Shell, { target, props }) on page load
  vite.config.js        two builds: SSR (Svelte bundled in) and client
src/assets/viewer/      build output (gitignored): server.js, viewer.js, viewer.css
```

- **Prebuilt, no toolchain for users.** `bun run build:viewer` runs both Vite builds. The output
  is produced before tests in CI and before publishing (`prepublishOnly`), and shipped in the
  package. Svelte, Rokkit, Vite, UnoCSS (and `shiki`, a required peer of `@rokkit/ui`) are dev
  dependencies only.
- **Server rendering at build time.** The site builder imports `src/assets/viewer/server.js` and
  renders every page's Shell to HTML; the client bundle hydrates it. No SvelteKit.
- **Article content** is the M1 renderer's site output, already sanitised, inserted with
  `{@html}`. Hydration data (nav, page meta) goes in a `<script type="application/json">` with
  `<` escaped, never as inline JS.
- **Rokkit.** TOC: `Tree` (data-first items, built-in keyboard navigation and ARIA), with items
  carrying `href` so entries render as real links. Search shortcuts: Rokkit's command registry and
  `shortcuts` action (`mod+k` global, `/`), registering "Search the book" as a command. The search
  UI itself is a native `<dialog>` with an ARIA combobox and listbox, not Rokkit's `CommandPalette`:
  the palette only filters registered commands by label, so it cannot show MiniSearch-ranked
  full-text hits with snippets (found while implementing 2.3). Styling: UnoCSS with the
  `@rokkit/unocss` preset and semantic tokens, the Tailwind reset (`@unocss/reset`), and only the
  Rokkit component themes the viewer uses (tree, item, connector), not the full theme bundle.
- **Theme (found while implementing 3.4).** The default skin maps surface and ink to one palette,
  so its dark block repeats the light values. The viewer uses Rokkit's `sea-glass` palette family,
  whose surface/ink are light/dark pairs, configured in `viewer/rokkit.config.js` (palettes, skin,
  colour space, `storageKey`) and passed to `presetRokkit`. Rokkit's config does not bring in
  component CSS (its `themes` option is unused by the preset in 1.16.2), so those come from
  `@rokkit/themes` imports. A blocking `_booksmith/theme.js` in `<head>` sets `data-mode` before
  first paint: it is Rokkit's own `themeInitScript` (`@rokkit/unocss/hooks`), written to a file at
  build time because the CSP refuses inline scripts — the reader's stored choice, else the system
  preference. Only an explicit toggle is stored, so readers who never
  toggle keep following their system setting live; `themable` is used without its `storageKey`
  because that would store the first-load mode. Printing switches to light and back.
- **Versions** (two-week rule at decision time): svelte 5.59.1, vite 8.3.8,
  @sveltejs/vite-plugin-svelte 7.3.1, unocss 66.13.0, @rokkit/* 1.16.2.
- **Risk → resolved.** A probe showed Rokkit's `Tree` server-renders real `<a href>` links with
  `aria-current`, but collapsed sections omit their children. The site builder therefore passes
  every section expanded, so the whole table of contents is in the no-JavaScript HTML; readers can
  collapse sections after hydration. The plain-list fallback was not needed.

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
