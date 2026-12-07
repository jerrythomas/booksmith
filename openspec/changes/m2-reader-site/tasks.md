# M2 tasks

## 1. Static site builder (`src/formats/site/`)

- [x] 1.1 Spec + impl: the site builder renders each page through the viewer's server render
      (`src/assets/viewer/server.js`) with the M1 renderer's article HTML
- [x] 1.2 Spec + impl: `exportBook(book, 'dist', { format: 'site' })` writes routes + assets + nav.json
- [x] 1.3 Spec + impl: README → folder route; landing page
- [x] 1.4 Spec + impl: pages readable with JS disabled (jsdom test without running scripts)

## 2. Search

- [x] 2.1 Spec + impl: section-level documents incl. inline-SVG text
- [x] 2.2 Spec + impl: serialised MiniSearch index; seeded-query acceptance test (10 queries)
- [x] 2.3 Viewer: search dialog opened by `/` and `mod+k` (Rokkit commands + shortcuts), results jump
      to `route#heading` (Rokkit `CommandPalette` cannot rank full text; see design.md)

## 3. Viewer

- [x] 3.1 Scaffold `viewer/` (Svelte 5 + Rokkit + UnoCSS, versions pinned in design.md) and
      `bun run build:viewer` emitting `src/assets/viewer/{server.js,viewer.js,viewer.css}`
      (gitignored; run before tests in CI and on prepublish); verify: a spec imports server.js and
      renders a Shell to HTML
- [x] 3.2 Shell: server-rendered TOC (Rokkit Tree rendering `<a href>`; plain-list fallback per
      design.md), outline, breadcrumb, prev/next, article; hydration data as escaped JSON; verify:
      no-JS jsdom spec finds every nav link and the article
- [x] 3.3 TOC tree with active-section tracking (scroll position rather than IntersectionObserver;
      a deep-linked or clicked section stays marked until the reader scrolls by hand)
- [x] 3.4 Theme toggle (Rokkit skins, light/dark), print CSS, 400 px layout, keyboard nav
      (pre-paint theme script, system preference until the reader chooses, skip link; verify:
      e2e/layout.e2e.js, including text contrast ≥ 7:1 in both themes)
- [x] 3.5 SVG lightbox with zoom/pan (inline SVG and SVG images; wheel/drag/buttons/keys; focus
      returns to the diagram; verify: e2e/lightbox.e2e.js)
- [x] 3.6 Playwright smoke: open, navigate, search, deep link (e2e/smoke.e2e.js; no console errors)

## 4. Serve

- [x] 4.1 Spec + impl: server serves the in-memory build; traversal attempts → 404
- [x] 4.2 Spec + impl: watcher → incremental rebuild → SSE `reload` with affected routes
      (rebuild ≈25 ms on the fixture. Save→event: polling (`poll`) < 1 s in tests; native macOS
      FSEvents measured 35 ms–1.4 s with one 4.85 s outlier, so the < 1 s measure holds reliably only
      with polling. Native events are unavailable in the command sandbox and under /var/folders/…/T)
- [x] 4.3 Spec + impl: loopback by default; remote-host warning
- [x] 4.4 CLI `serve`, `build --site`; docs updated

## Success measure (recorded 2026-12-07)

- Seeded queries: 10 of 10 rank the expected section first, 5 on the design-docs fixture and 5 on
  this repo's `docs/` (`spec/search/index.spec.js`)
- Reload after save < 1 s: met with `serve --poll` (`spec/serve/preview.spec.js`); native macOS
  file events measured 35 ms–1.4 s with one 4.85 s outlier, so not guaranteed without `--poll`;
  decided: native events stay the default, `--poll` is documented in the README for fast reloads
- No horizontal scroll at 400 px: every page of the fixture (`e2e/layout.e2e.js`) and all 7 pages
  of `docs/` (checked with Playwright against `booksmith serve docs`)
- Lighthouse accessibility ≥ 95: **not yet measured** — running Lighthouse 13.6.0 needs approval
  to download it; covered meanwhile by the keyboard, skip-link, landmark and contrast (≥ 7:1 in both
  themes) browser tests
