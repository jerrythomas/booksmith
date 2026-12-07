# Checkpoint

**Slice:** M2 reader site — 17/17 tasks; success measure recorded except Lighthouse
**Branch:** `feature/restructure` (draft PR #4 → develop) · updated 2026-12-07 · last `7c6379b`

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

- Lighthouse accessibility ≥ 95 not measured (downloading Lighthouse 13.6.0 needs approval)
- Confirm CI green on `7c6379b`, then archive M2 (ask: sync and archive)

## Next command

`CHROME_PATH=<playwright chromium> npx lighthouse@13.6.0 <url> --only-categories=accessibility`
against `booksmith serve` (fixture and `docs/`), then `openspec-archive-change m2-reader-site`.

## Open questions

- Live reload default: native file events (35 ms–1.4 s on macOS, one 4.85 s outlier) or polling?
- CI: `actions/checkout@v3` / `setup-node@v3` are mutable tags on EOL Node 20
- Real Mermaid render needs `mmdc`'s headless Chrome; only the failure path is verified

## Known broken

- `booksmith import` fails on real EPUBs (OPF root mismatch) — M6 task 1.0
- Lint: 15 errors repo-wide, all in files M2 did not touch (`formats/epub/import.js`,
  `formats/index.js`, `formats/epub/index.js`, two specs)
