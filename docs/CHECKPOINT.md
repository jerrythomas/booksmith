# Checkpoint

**Slice:** M2 reader site complete and archived; M3 (review annotations) next
**Branch:** `feature/restructure` (draft PR #4 → develop) · updated 2026-12-07 · M2 archived

## Done

- M0 and M1 archived; main specs `cli`, `epub-export`, `book-loading`, `render-pipeline`.
- M2: Svelte 5 + Rokkit viewer (prerendered with `svelte/server`, hydrated by a prebuilt bundle);
  `build --site`, `serve` (live reload, loopback default, `--poll`); MiniSearch search (incl. SVG
  text); TOC tree, outline tracking, breadcrumb, prev/next; pre-paint light/dark theme (sea-glass)
  following the system until toggled; print, 400 px, skip link; diagram lightbox (zoom/pan).
- Tests: 349 unit, 24 Playwright (layout, lightbox, reading, search, smoke).
- Success measure in the change's tasks.md: queries 10/10, reload < 1 s with `--poll`, no
  sideways scroll at 400 px on fixture and `docs/`.

## Remaining

- M2 archived (`openspec/changes/archive/2026-12-07-m2-reader-site`); main specs now add
  `reader-site` and `search`. Success measure met (Lighthouse a11y 100 on 4 pages).
- Next milestone: M3 review annotations (`m3-review-annotations`, 0/9); queued: M4, M5, M6

## Next command

`openspec-apply-change m3-review-annotations` (re-read its design against the M2 viewer first)

## Open questions

- CI: `actions/checkout@v3` / `setup-node@v3` are mutable tags on EOL Node 20
- Real Mermaid render needs `mmdc`'s headless Chrome; only the failure path is verified

## Known broken

- `booksmith import` fails on real EPUBs (OPF root mismatch) — M6 task 1.0
- Lint: 15 errors repo-wide, all in files M2 did not touch (`formats/epub/import.js`,
  `formats/index.js`, `formats/epub/index.js`, two specs)
