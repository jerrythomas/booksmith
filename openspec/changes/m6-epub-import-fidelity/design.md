# Design

## Context

See proposal.md for the motivation. Current import (`src/formats/epub/import.js`) extracts the zip
with adm-zip, reads manifest/spine through `convertOpfToMetadata`, converts each spine item with
`body.textContent`, names files from `<title>`, flattens assets to `assets/<basename>`, and writes
via its own `writeBookToDisk`. `navigation.js` can already parse nav.xhtml and (after M0) the NCX
into `{ title, href, level, children }` trees; `extractTocFromEpub` is a stub. The planning notes
in `.rules/design/epub/*.md` (content mapper, structure generator, HTML processor) are reused below
in a smaller form.

## Goals / Non-Goals

**Goals:**

- Faithful Markdown for typical trade books and technical books (EPUB 2 and 3)
- Output that the M1 loader and M2 reader handle with no special cases

**Non-Goals:**

- Fixed-layout EPUBs, MathML conversion (kept as inline HTML), media overlays, DRM-protected files
- Per-publisher CSS styling (the stylesheet is kept as an asset, not translated)

## Decisions

### HTML → Markdown with turndown + GFM plugin

Turndown is mature, rule-based, and runs on the jsdom document we already create.
Alternative: rehype-remark through the M1 unified stack. That would keep one AST toolchain, but
it handles arbitrary publisher HTML less forgivingly, and M6 does not need to share HAST with
rendering. Custom turndown rules handle `<figure>/<figcaption>`, `epub:type="footnote"` asides
(converted to GFM footnotes), and `keep` for unsupported elements, which pass through the M1
sanitiser schema.

### Pipeline in four pure stages

1. `readPackage(epubPath)` → `{ opf, files: Map<path, Buffer>, opfDir }`
2. `resolveToc(pkg)` → TOC tree (`extractTocFromEpub`: nav → NCX → spine-derived)
3. `planOutput(toc, pkg)` → ordered list of output entries
   (`outPath`, `sourceHref`, `fragmentStart`, `fragmentEnd`, `title`) plus a link map
   `sourceHref#id → outPath#slug`
4. `convert(plan, pkg, linkMap)` → Book (`contents` with Markdown, `assets` with preserved paths)

Then `saveBook(book, output)` writes it. Each stage is unit-testable with small XHTML strings. Only
stage 1 touches the zip.

### Fragment splitting on the DOM

For entries that share a file, the DOM is cut between the anchor elements in document order. The
start anchor's nearest block ancestor begins the slice, and the next entry's anchor ends it. Text
before the first anchor goes to the parent entry (or a `README.md`).

### Heading slugs computed with the M1 slugger

The link map needs the slug M1 will generate for the target heading. M6 imports the M1 slug
function (`github-slugger` rules) so the two cannot drift. Links to an id that is not on a heading
are pointed at the nearest preceding heading.

### YAML front matter in saveBook

`saveBook` currently writes JSON between `---` fences. It switches to the `yaml` package for
readability. `front-matter` already parses both forms, so existing folders still load.

## Risks / Trade-offs

- [Publisher HTML is messy: nested spans, `<div>` paragraphs] → normalise with a pre-pass (unwrap
  empty spans, convert `div.p`/`p`-like classes to `<p>`), and test against three real EPUB fixtures
  with permissive licences
- [Fragment cutting loses text in odd DOMs] → invariant test: the concatenated plain text of all
  output files equals the plain text of the source spine (whitespace-normalised)
- [Large books are slow in jsdom] → parse each spine file once and reuse it for every fragment;
  measure on a ~5 MB EPUB and record the time in the change before archive
- [Layout change breaks users' existing imports] → listed as BREAKING; the package is pre-1.0 (`next`)

## Migration Plan

No data migration. Re-import from the EPUB to get the new layout. Rollback is reverting the
change; the previous import code is in git history.
