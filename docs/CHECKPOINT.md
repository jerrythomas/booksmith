# Checkpoint

**Slice:** M3 review annotations — 7/9 tasks (back end done; viewer next)
**Branch:** `feature/restructure` (draft PR #4 → develop) · updated 2026-12-07 · last `79bd3b5`

## Done

- M0, M1, M2 archived; main specs `cli`, `epub-export`, `book-loading`, `render-pipeline`,
  `reader-site`, `search`.
- M3 plan tightened (`839dca1`): same-origin JSON-only writes, cli spec for `review`, UI only
  under `serve`, lossless JSON packet, exact section-text definition.
- M3 tasks 1–5, 7, 8: JSONL store with ULIDs (`src/review/store.js`); anchoring
  (`sections.js`, `anchor.js`: 40/40 re-anchored after edits elsewhere, 40/40 orphaned when
  deleted); orphans listed never removed (`resolve.js`); SVG targets (`svg.js`); serve API
  (`src/serve/annotations.js`: loopback Host + Origin + JSON, 64 KB, 500 not crash);
  `review export|list` (`packet.js`, `commands.js`); `serve --author`.
- Suite 430/430 unit; lint clean on M3 files.

## Remaining

- Task 6: viewer (serve only) — select → annotate popover; highlights; side panel with filters;
  threads; resolve. Uses `domSections`/`sectionTextNodes`/`domDiagrams` from `src/review/`.
- Task 9: Playwright — annotate, edit the file elsewhere, reload, still highlighted.
- Then success measure, push + CI, archive M3 (ask).

## Next command

`openspec-apply-change m3-review-annotations` (task 6), tests first in `e2e/annotations.e2e.js`.

## Open questions

- CI: `actions/checkout@v3` / `setup-node@v3` are mutable tags on EOL Node 20
- Real Mermaid render needs `mmdc`'s headless Chrome; only the failure path is verified

## Known broken

- `booksmith import` fails on real EPUBs (OPF root mismatch) — M6 task 1.0
- Lint: errors remain repo-wide only in files M2/M3 did not touch (`formats/epub/import.js`,
  `formats/index.js`, `formats/epub/index.js`, two specs)
