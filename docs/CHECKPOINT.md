# Checkpoint

**Slice:** M6 EPUB import fidelity — 17/17 tasks; awaiting a real-EPUB check, then archive
**Branch:** `develop` (PR #4 and #5 merged); **released `1.0.0-next.5`** to npm (`latest`) · updated 2026-12-07

## Done

- M0–M3 archived; main specs `cli`, `epub-export`, `book-loading`, `render-pipeline`,
  `reader-site`, `search`, `review-annotations`. Suite 494 unit, 34 Playwright.

## Remaining

- Released 1.0.0-next.5 (npm `latest` + `next`) via `.github/workflows/publish.yml`.
- Real-library check (30 EPUBs, 2026-12-12) found and fixed on PR #8 (`fix/epub-real-books`):
  Calibre `<body id>` anchors crashed import (3 books); Range slicing was quadratic (94 s → 2 s);
  `%2C`/`%26` links; links to `<body id>`; links inside kept HTML (footnotes, tables) never
  rewritten; non-ASCII link fragments broken on the site. Now 30/30 import, no words lost,
  26/30 pass the browser check; the other 4 are faults in the source books.
- Tests: 658 unit, 41 Playwright.
- Open: many imported pages have no h1 (titles as images/h2); site shows no page title then.
- Then: archive M6, M5 emaki (last milestone).

## Next command

Merge PR #8, then `openspec-archive-change m6-epub-import-fidelity`.

## Open questions

- CI: `actions/checkout@v3` / `setup-node@v3` are mutable tags on EOL Node 20
- Real Mermaid render needs `mmdc`'s headless Chrome; only the failure path is verified

## Known broken

- None known.
