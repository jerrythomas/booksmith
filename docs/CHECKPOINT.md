# Checkpoint

**Slice:** `imported-pages-polish` — 7/7 tasks; PR open, then archive
**Branch:** `feat/imported-pages-polish` · updated 2026-12-12

## Done

- M0–M4 and M6 archived (PR #9); main specs include `epub-import`. Released `1.0.0-next.5`.
- PR #8 merged: real-library EPUB fixes (Calibre anchors, speed, encoded links, kept-HTML links,
  accented fragments).
- This slice: imported assets live under `assets/` (cover and image refs follow); the site shows
  the page title as h1 when a page has none (outside the article, so annotation offsets hold);
  import no longer prints jsdom stylesheet stack traces.
- Real-library re-check (30 EPUBs): all import, every page has an h1, all images load; 27/30
  clean, the other 3 are source-book faults (missing anchors, cover outside spine) or an
  external image blocked by the CSP by design.
- Tests: 662 unit, 41 Playwright; lint 0 errors (8 old warnings).

## Remaining

- Merge the PR, archive `imported-pages-polish` (syncs `epub-import`, `reader-site`).
- M5 emaki stories (last milestone).

## Next command

`gh pr merge <pr> --merge`, then `openspec-archive-change imported-pages-polish`.

## Open questions

- Imported stylesheets and fonts are kept under `assets/` though nothing uses them; drop them?
- CI: `actions/checkout@v3` / `setup-node@v3` are mutable tags on EOL Node 20
- Real Mermaid render needs `mmdc`'s headless Chrome; only the failure path is verified

## Known broken

- None known.
