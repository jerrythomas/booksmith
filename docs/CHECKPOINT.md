# Checkpoint

**Slice:** M2 reader site — 15/17 tasks
**Branch:** `feature/restructure` (draft PR #4 → develop) · updated 2026-12-07 · last `97b323c`

## Done

- M0 and M1 archived; main specs `cli`, `epub-export`, `book-loading`, `render-pipeline`.
- M2 (Svelte 5 + Rokkit viewer, prerendered with `svelte/server`, hydrated by a prebuilt bundle):
  `build --site`, `serve` (live reload, loopback default, `--poll`), MiniSearch full-text search
  (incl. SVG text), TOC tree, outline with section tracking, breadcrumb, prev/next.
- Task 3.4: pre-paint theme (`_booksmith/theme.js`), system preference until the reader toggles,
  sea-glass palette (real dark values), Tailwind reset, print shows only the article, article
  first at 400 px, skip link. Suite 349/349 unit, 18/18 Playwright.

## Remaining

- 3.5 SVG lightbox with zoom/pan
- 3.6 Playwright smoke (open, navigate, search, deep link — mostly covered already)
- Record the success measure; README status row; push + CI; archive M2 (ask: sync and archive)

## Next command

`openspec-apply-change m2-reader-site` (task 3.5), tests first in `e2e/lightbox.e2e.js`.

## Open questions

- Live reload "< 1 s": met with `--poll`; native macOS FSEvents measured 35 ms–1.4 s (one 4.85 s
  outlier). Keep native as default or switch the default to polling?
- CI: `actions/checkout@v3` / `setup-node@v3` are mutable tags on EOL Node 20
- Real Mermaid render needs `mmdc`'s headless Chrome; only the failure path is verified

## Known broken

- `booksmith import` fails on real EPUBs (OPF root mismatch) — M6 task 1.0
- Lint: 15 errors repo-wide, all in files M2 did not touch (`formats/epub/import.js`,
  `formats/index.js`, `formats/epub/index.js`, two specs)
