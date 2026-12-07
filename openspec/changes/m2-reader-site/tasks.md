# M2 tasks

## 1. Static site builder (`src/formats/site/`)

- [ ] 1.1 Spec + impl: the site builder renders each page through the viewer's server render
      (`src/assets/viewer/server.js`) with the M1 renderer's article HTML
- [ ] 1.2 Spec + impl: `exportBook(book, 'dist', { format: 'site' })` writes routes + assets + nav.json
- [ ] 1.3 Spec + impl: README → folder route; landing page
- [ ] 1.4 Spec + impl: pages readable with JS disabled (jsdom test without running scripts)

## 2. Search

- [ ] 2.1 Spec + impl: section-level documents incl. inline-SVG text
- [ ] 2.2 Spec + impl: serialised MiniSearch index; seeded-query acceptance test (10 queries)
- [ ] 2.3 Viewer: search in a Rokkit `CommandPalette`, `/` and `mod+k`, results jump to `route#heading`

## 3. Viewer

- [ ] 3.1 Scaffold `viewer/` (Svelte 5 + Rokkit + UnoCSS, versions pinned in design.md) and
      `bun run build:viewer` emitting `src/assets/viewer/{server.js,viewer.js,viewer.css}`
      (gitignored; run before tests in CI and on prepublish); verify: a spec imports server.js and
      renders a Shell to HTML
- [ ] 3.2 Shell: server-rendered TOC (Rokkit Tree rendering `<a href>`; plain-list fallback per
      design.md), outline, breadcrumb, prev/next, article; hydration data as escaped JSON; verify:
      no-JS jsdom spec finds every nav link and the article
- [ ] 3.3 TOC tree with active-section tracking (IntersectionObserver)
- [ ] 3.4 Theme toggle (Rokkit skins, light/dark), print CSS, 400 px layout, keyboard nav
- [ ] 3.5 SVG lightbox with zoom/pan
- [ ] 3.6 Playwright smoke: open, navigate, search, deep link

## 4. Serve

- [ ] 4.1 Spec + impl: server serves the in-memory build; traversal attempts → 404
- [ ] 4.2 Spec + impl: watcher → incremental rebuild → SSE `reload` with affected routes
- [ ] 4.3 Spec + impl: loopback by default; remote-host warning
- [ ] 4.4 CLI `serve`, `build --site`; docs updated
