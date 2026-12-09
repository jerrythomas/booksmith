# Proposal

## Why

`booksmith import` throws away almost everything except plain text. `htmlToMarkdown` returns
`body.textContent`, so headings, emphasis, links, lists, tables and images are lost. Files are
split by spine item instead of by the book's table of contents. The navigation parsers already
exist (EPUB3 nav, and EPUB2 NCX from M0) but nothing calls them: `extractTocFromEpub` is a stub.
An imported book should open in the M1 loader and M2 reader looking like the original.

## What Changes

- Real HTML → Markdown conversion that keeps headings, emphasis, links, lists, tables, code,
  blockquotes, images and figures. Markup with no Markdown equivalent is kept as sanitised
  inline HTML rather than dropped.
- The book is split along its table of contents (EPUB3 nav, falling back to the NCX, then the
  spine). Nested TOC entries become numbered folders. Fragment-targeted entries
  (`chapter.xhtml#sec2`) become separate files cut at that anchor.
- Assets are extracted with their relative folder structure preserved (no more flattening to
  `assets/<basename>`, which collides). Image references in the Markdown are rewritten to the
  new paths.
- Internal links (`other.xhtml#id`) are rewritten to `relative/path.md#slug`, matching the
  heading ids M1 generates, so they resolve in the reader and in a re-export.
- Richer metadata: description, publisher, date, identifiers, subjects, series and cover.
  Front matter on each file records its source href.
- Import writes through the shared `saveBook` with YAML front matter. The private
  `writeBookToDisk` duplicate is removed.
- **BREAKING**: the on-disk layout of imported books changes (TOC-based numbered folders,
  preserved asset paths). Books imported with earlier versions are not migrated.

## Capabilities

### New Capabilities

- `epub-import`: converting an EPUB 2/3 package into a Booksmith Markdown folder that keeps
  structure, formatting, assets, links and metadata.

### Modified Capabilities

None. There are no baseline specs in `openspec/specs/` yet; this is the first `epub-import` spec.

## Impact

- Code: `src/formats/epub/import.js` (rewritten), `src/formats/epub/navigation.js`
  (`extractTocFromEpub` implemented), new `src/formats/epub/html-to-md.js` and
  `src/formats/epub/split.js`. `src/core/io.js` writes YAML front matter.
- Dependencies: adds `turndown` and `turndown-plugin-gfm` (HTML → Markdown) and `yaml`.
  Reuses `jsdom`.
- Depends on M0 (NCX parser, green suite) and M1 (`loadFolder`, heading-id slug rules,
  render pipeline for the round-trip check).
- Docs: README import status, `.rules/design/epub/tracking.md` superseded by this change.
