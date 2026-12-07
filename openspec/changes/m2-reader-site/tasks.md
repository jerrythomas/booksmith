# M2 tasks

## 1. Static site builder (`src/formats/site/`)

- [ ] 1.1 Spec + impl: page shell template (article, TOC, outline, prev/next, breadcrumb)
- [ ] 1.2 Spec + impl: `exportBook(book, 'dist', { format: 'site' })` writes routes + assets + nav.json
- [ ] 1.3 Spec + impl: README → folder route; landing page
- [ ] 1.4 Spec + impl: pages readable with JS disabled (jsdom test without running scripts)

## 2. Search

- [ ] 2.1 Spec + impl: section-level documents incl. inline-SVG text
- [ ] 2.2 Spec + impl: serialised MiniSearch index; seeded-query acceptance test (10 queries)
- [ ] 2.3 Viewer: search dialog, `/` and `mod+k`, results jump to `route#heading`

## 3. Viewer

- [ ] 3.1 Decide stack (roadmap §5.1); scaffold `viewer/`, build to `src/assets/viewer/`
- [ ] 3.2 TOC tree with active-section tracking (IntersectionObserver)
- [ ] 3.3 Theme toggle, print CSS, 400 px layout, keyboard nav
- [ ] 3.4 SVG lightbox with zoom/pan
- [ ] 3.5 Playwright smoke: open, navigate, search, deep link

## 4. Serve

- [ ] 4.1 Spec + impl: server serves the in-memory build; traversal attempts → 404
- [ ] 4.2 Spec + impl: watcher → incremental rebuild → SSE `reload` with affected routes
- [ ] 4.3 Spec + impl: loopback by default; remote-host warning
- [ ] 4.4 CLI `serve`, `build --site`; docs updated
