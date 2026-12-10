# Checkpoint

**Slice:** M6 EPUB import fidelity — 17/17 tasks; awaiting a real-EPUB check, then archive
**Branch:** `develop` (PR #4 and #5 merged); **released `1.0.0-next.5`** to npm (`latest`) · updated 2026-12-07

## Done

- M0–M3 archived; main specs `cli`, `epub-export`, `book-loading`, `render-pipeline`,
  `reader-site`, `search`, `review-annotations`. Suite 494 unit, 34 Playwright.

## Remaining

- M6 done: `booksmith import` rebuilt as a pipeline — defensive `readPackage` (size caps, no
  escaping names/hrefs), `parseOpf`, TOC from nav → NCX → spine, numbered layout, DOM splitting
  at anchors (text conserved), turndown + GFM Markdown (figures, footnotes, sanitised kept HTML,
  publisher-markup pre-pass), links to heading slugs, assets at their paths, full metadata,
  `--force` for non-empty folders. Round trip passes epubcheck. ~5 MB EPUB imports in ~3.5 s.
  Old OPF/nav readers and `xml2js` removed; repo lint now 0 errors (8 old warnings).
- Tests: 646 unit, 41 Playwright. CI fix: fuzzy re-anchoring now needs each side's whole
  context within 30% edits (a deleted list item had re-attached to its sibling via a shared
  `porters: ` ending); un-awaited `rejects` in `spec/core/folder.spec.js` fixed.
- Before archive: the design asks for one real EPUB checked by hand (user to choose).
- Released 1.0.0-next.5 via `.github/workflows/publish.yml` (trusted publishing, provenance);
  verified by installing from npm and building docs/ to a styled site + EPUB. Packaging fix:
  `viewer.css` now ships (spec/package.spec.js). `next` dist-tag still at 1.0.0-next.0.
- Then: M5 emaki (last milestone).

## Next command

`booksmith import --source <real.epub> --output /tmp/check`, review, then `openspec-archive-change m6-epub-import-fidelity`.

## Open questions

- `npm dist-tag add booksmith@1.0.0-next.5 next` needs the user's npm login (2FA)
- CI: `actions/checkout@v3` / `setup-node@v3` are mutable tags on EOL Node 20
- Real Mermaid render needs `mmdc`'s headless Chrome; only the failure path is verified

## Known broken

- None known.
