# M1 tasks (red → green → commit, one bullet per commit)

## 1. Loader

- [x] 1.1 Fixture `spec/fixtures/design-docs/` (no book.json): README.md, 01-overview.md,
      02-architecture/{README.md, 01-data-flow.md, diagram.svg}, cross-links, a broken link
- [x] 1.2 Spec + impl `loadFolder`: loads without book.json; title from README H1
      (`loadBook` now delegates to it; `scanBookFolder` removed so there is one loader)
- [x] 1.3 Spec + impl title resolution order and humanised filename fallback
- [x] 1.4 Spec + impl ordering rules + default ignores + `.booksmithignore`
      (reading order is now per folder; the old global prefix sort mixed folders)
- [x] 1.5 Spec + impl `content.id` stability and `book.source`

## 2. Navigation

- [x] 2.1 Spec + impl `buildNav` from folders/files/headings
- [x] 2.2 Spec + impl `SUMMARY.md` override (+ warning for unlisted files)

## 3. Render pipeline

- [x] 3.1 Spec + impl `createRenderer` with GFM, front matter stripped, heading ids
- [x] 3.2 Spec + impl link rewriting for both targets, fragments preserved, broken links collected
- [x] 3.3 Spec + impl SVG: referenced (img) and inline modes; asset collection
- [x] 3.4 Spec + impl sanitisation with an XSS payload corpus (script, onload, javascript:, foreignObject)
- [x] 3.5 Spec + impl optional mermaid (skipped with a warning when the CLI is absent)
      (also when it fails, e.g. no headless Chrome; verified against the real mmdc on this machine)

## 4. Wire-up

- [x] 4.1 EPUB exporter uses the renderer (epubcheck still green); nav.xhtml built from `book.nav`
      (design-docs fixture also passes epubcheck: 0 errors, 0 warnings)
- [x] 4.2 `validate` reports broken links and missing assets
- [x] 4.3 CLI `build <folder> --epub <file>`; `export` becomes an alias
      (`export` keeps its own flags and is documented as the older form)
- [x] 4.4 Acceptance: build this repo's `docs/` to EPUB in CI
      (`spec/formats/epub/epubcheck.spec.js`: 0 broken links, 0 epubcheck errors)
- [x] 4.5 Spec + impl lossless save: `saveBook` writes only user front matter and non-default
      `book.json` fields; `clean` in place on an already-clean book changes no bytes (found during M0)

## Success measure (recorded 2026-12-07)

- `booksmith build ./docs --epub …` succeeds on this repo's `docs/` (no `book.json`), with 0 broken
  links and 0 epubcheck errors (`spec/formats/epub/epubcheck.spec.js`, runs in CI)
- the design-docs fixture (cross-links, inline SVG, a broken link) exports with epubcheck 0 errors
  and 0 warnings
- site and EPUB rendering share one pipeline and produce the same structure apart from link and
  asset URLs (`spec/render/pipeline.spec.js`)
- `clean` in place and `clean --output` leave the design-docs book byte-identical (`diff -r`)
