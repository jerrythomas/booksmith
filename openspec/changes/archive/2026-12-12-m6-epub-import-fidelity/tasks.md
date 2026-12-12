# Tasks

Prerequisites: M0 archived (NCX parser, green suite); M1 loader and slugger available.

## 1. Fixtures

- [x] 1.0 Reproduce first: an unmocked spec importing `spec/fixtures/extract/minimal.epub` through `importBook`; it fails today with `Cannot read properties of undefined (reading 'metadata')` because `convertXmlToJson` (xml2js `explicitRoot: false`) drops the `package` root that `convertOpfToMetadata` reads, and the OPF spec mocks that shape; verify: spec red, then green after the fix
- [x] 1.1 Add small hand-written EPUB fixtures built in a test helper from XHTML strings (nested TOC, fragment TOC, NCX-only, duplicate asset names, footnotes, messy publisher markup); verify: helper spec builds each and `extractEpub` reads it
- [x] 1.2 Treat the archive as untrusted: hrefs resolved with `path.posix` inside the package (escapes rejected), entry/size caps (10,000 entries, 100 MB each, 512 MB total), output paths through `resolveInRoot`; verify: escape and zip-bomb specs

## 2. TOC resolution

Note from M1: semgrep flags `path.join(opfDir, href)` in today's `import.js`; it only builds zip
entry names, but the rewrite should resolve hrefs with `path.posix` and reject `..` escapes.

- [x] 2.1 Implement `extractTocFromEpub` with the nav → NCX → spine fallback; verify: spec covers all three sources and returns the same tree shape

## 3. HTML → Markdown

- [x] 3.1 Add `turndown` + GFM plugin; `html-to-md.js` converts headings, emphasis, lists, tables, code, blockquotes, images; verify: spec per element type
- [x] 3.2 Custom rules for figure/figcaption, footnotes → GFM footnotes, and pass-through of unsupported elements via the sanitiser; verify: spec, including that `<script>` and `on*` are stripped
- [x] 3.3 Pre-pass normalising publisher markup (empty spans, div-paragraphs); verify: spec with a messy-markup sample

## 4. Output planning and splitting

- [x] 4.1 `planOutput`: numbered folders and files from the TOC, `README.md` for parent text; verify: spec for the nested-TOC scenario paths
- [x] 4.2 Fragment splitting on the DOM; verify: spec for the two-anchor scenario plus the text-conservation invariant
- [x] 4.3 Link map `href#id → path.md#slug` using the M1 slugger, with nearest-heading fallback and warnings for unresolved links; verify: cross-chapter link spec

## 5. Assets and metadata

- [x] 5.1 Extract assets with preserved relative paths and rewrite image references; verify: duplicate-basename spec
- [x] 5.2 Map full OPF metadata (description, publisher, date, identifiers, subjects, series, cover) to `book.json`; front matter with title + source href; verify: cover + ISBN spec

## 6. Wire-up

- [x] 6.1 Existing JSON front matter still loads (saveBook already writes YAML since M1); verify: io spec
- [x] 6.2 Rewrite `importEpub` as the four-stage pipeline, delete `writeBookToDisk` and the textContent converter; verify: `bun run test:ci` green
- [x] 6.3 Round trip: import `minimal.epub` → load → export → epubcheck 0 errors, TOC titles equal; verify: integration spec in CI
- [x] 6.4 Measure import time on a generated ~5 MB EPUB and record it in this file; update the README import status
      (measured 2026-12-07, Apple M4 Max, Node 25.8.0: a generated EPUB of 4.05 MB on disk, 5.98 MB
      uncompressed, 160 chapters with 3 fragment sections, footnotes, cross-chapter links and a
      25 KB incompressible image each → 640 pages and 160 images, 0 warnings; import 3.3–3.7 s,
      write 0.2–0.3 s over three runs; README status updated)
- [x] 6.5 `booksmith import` refuses a non-empty output folder unless `--force`; verify: CLI spec
- [x] 6.6 Real-library check (2026-12-12): 30 real EPUBs (Calibre, InDesign, Sigil, Kindle
      conversions) all import in 1–6 s with no words lost (per-word diff against the source text);
      served and checked in Chromium (~1,600 pages, ~10,000 internal links, search): 27/30 clean,
      the other 3 are faults in the source books (missing anchors, a cover outside the spine) or
      an external image the site CSP blocks by design. Fixes landed in PR #8.

## Workflow follow-up

- Mark `.rules/design/epub/tracking.md` as superseded by this change
- Archive with `openspec archive m6-epub-import-fidelity` after 6.3 passes in CI
