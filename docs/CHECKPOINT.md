# Checkpoint

**Slice:** M3 review annotations complete and archived; M4 (AI chat editing) next
**Branch:** `feature/restructure` (draft PR #4 → develop) · updated 2026-12-07

## Done

- M0–M3 archived; main specs `cli`, `epub-export`, `book-loading`, `render-pipeline`,
  `reader-site`, `search`, `review-annotations`.
- M3: JSONL store with ULIDs; anchoring (section text shared by Node and browser; exact →
  page → fuzzy in own section with both neighbours); orphans listed never removed; SVG targets;
  serve API (loopback Host + Origin + JSON, 64 KB, 500 not crash); `review export|list`;
  `serve --author`; viewer: select → Annotate, CSS Custom Highlight API, side panel (filters,
  threads, resolve, jump), diagram picking in the lightbox; review tools as a lazy chunk.
- Viewer entry is content-hashed (`viewer-<hash>.js`); 140 KB budget test on it.
- Tests: 438 unit, 34 Playwright (one worker; serves a temp copy of the fixture).
- Success measure: 40/40 re-anchored, 40/40 orphaned when deleted, JSON packet byte-identical.

## Remaining

- M3 archived (`openspec/changes/archive/2026-12-07-m3-review-annotations`); CI green on `728bd44`
- Next: M4 AI chat editing (`m4-ai-chat-editing`, 0/15; consumes the JSON review packet);
  queued M5, M6

## Next command

`openspec-apply-change m4-ai-chat-editing` (re-read its design against M2/M3 first)

## Open questions

- CI: `actions/checkout@v3` / `setup-node@v3` are mutable tags on EOL Node 20
- Real Mermaid render needs `mmdc`'s headless Chrome; only the failure path is verified

## Known broken

- `booksmith import` fails on real EPUBs (OPF root mismatch) — M6 task 1.0
- Lint: errors remain repo-wide only in files M2/M3 did not touch (`formats/epub/import.js`,
  `formats/index.js`, `formats/epub/index.js`, two specs)
