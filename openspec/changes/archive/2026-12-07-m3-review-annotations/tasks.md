# M3 tasks

- [x] 1 Spec + impl `src/review/store.js`: append/read JSONL, latest-op-wins fold, schema v1, ULIDs
- [x] 2 Spec + impl `src/review/anchor.js` and section text (shared by Node and the viewer): create
      selector from a selection; resolve after edits (corpus of 40: 40/40 re-anchored after edits
      elsewhere, 40/40 orphaned once their text is deleted; `spec/review/corpus.spec.js`)
- [x] 3 Spec + impl orphan detection; orphans listed, never removed
- [x] 4 Spec + impl SVG targets (element id, else text content; SVG images as a whole, by source)
- [x] 5 Spec + impl serve API: list/create/update; same-origin JSON writes only (403/415), body
      limit 64 KB (413), no writes on a non-loopback host
- [x] 6 Viewer (serve only): select → annotate popover; highlights; side panel with filters;
      threads; resolve (CSS Custom Highlight API, no article DOM changes; review code is a lazy
      chunk so static readers never download it; verify: e2e/annotations.e2e.js)
- [x] 7 Spec + impl `review export` (md + json) and `review list`; JSON packet round-trip is
      byte-identical
- [x] 8 Spec + impl author resolution (flag > env > git config > "anonymous")
- [x] 9 Playwright: annotate, edit the file elsewhere, reload, annotation still highlighted (and orphaned once deleted; e2e/reanchor.e2e.js)

## Success measure (recorded 2026-12-07)

- Re-anchoring: 40 of 40 annotations on this repo's `docs/` (≥ 95 % required) still resolve to
  their exact words after scripted edits elsewhere in the same files
  (`spec/review/corpus.spec.js`); in the browser, the preview reloads after an edit and the same
  words stay highlighted (`e2e/reanchor.e2e.js`)
- Orphans: 40 of 40 (100 %) become `orphaned` once their quoted text is deleted, and none are
  dropped: they stay in the store, the panel and `review list` (`corpus.spec.js`,
  `resolve.spec.js`, `e2e/reanchor.e2e.js`)
- JSON packet read back and exported again is byte-identical (`spec/review/packet.spec.js`,
  `spec/review/cli.spec.js`)
