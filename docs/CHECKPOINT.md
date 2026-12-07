# Checkpoint

**Slice:** M3 review annotations — 9/9 tasks; success measure met; archive pending
**Branch:** `feature/restructure` (draft PR #4 → develop) · updated 2026-12-07

## Done

- M0, M1, M2 archived; main specs `cli`, `epub-export`, `book-loading`, `render-pipeline`,
  `reader-site`, `search`.
- M3: JSONL store with ULIDs; anchoring (section text shared by Node and browser; exact →
  page → fuzzy in own section with both neighbours); orphans listed never removed; SVG targets;
  serve API (loopback Host + Origin + JSON, 64 KB, 500 not crash); `review export|list`;
  `serve --author`; viewer: select → Annotate, CSS Custom Highlight API, side panel (filters,
  threads, resolve, jump), diagram picking in the lightbox; review tools as a lazy chunk.
- Viewer entry is content-hashed (`viewer-<hash>.js`); 140 KB budget test on it.
- Tests: 438 unit, 34 Playwright (one worker; serves a temp copy of the fixture).
- Success measure: 40/40 re-anchored, 40/40 orphaned when deleted, JSON packet byte-identical.

## Remaining

- Push, confirm CI, archive M3 with spec sync (ask the user)
- Then M4 (AI chat editing; consumes the JSON review packet), M5, M6

## Next command

`openspec-archive-change m3-review-annotations`

## Open questions

- CI: `actions/checkout@v3` / `setup-node@v3` are mutable tags on EOL Node 20
- Real Mermaid render needs `mmdc`'s headless Chrome; only the failure path is verified

## Known broken

- `booksmith import` fails on real EPUBs (OPF root mismatch) — M6 task 1.0
- Lint: errors remain repo-wide only in files M2/M3 did not touch (`formats/epub/import.js`,
  `formats/index.js`, `formats/epub/index.js`, two specs)
