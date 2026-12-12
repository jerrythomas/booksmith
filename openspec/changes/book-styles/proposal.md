# Proposal

## Why

Imported books keep their publisher stylesheets and fonts under `assets/`, but nothing uses
them: the EPUB export and the reading site both render with Booksmith's own styles. Some authors
want the book to keep its original look (its fonts, paragraph indents, heading styles), so the
book's own CSS should be usable, by choice.

## What Changes

- `book.json` gains `config.styles`: a list of stylesheets inside the book folder. It is empty
  by default, so nothing changes for existing books.
- `booksmith import --styles` fills `config.styles` with the EPUB's stylesheets, in manifest
  order. Without the flag the stylesheets are still kept, just not used.
- EPUB export links every listed stylesheet from every page (the files are already packaged).
- The reading site applies the listed stylesheets to the page content only: the build writes one
  generated stylesheet in which every rule is confined to the article, `html`/`body`/`:root`
  rules apply to the article itself, relative `url()`s are rewritten to the site's asset paths,
  and anything loaded from outside the book (remote URLs, `@import`) is dropped.
- Saving a book keeps the other keys of its `book.json` (today a metadata change rewrites the
  file with only `metadata`, which would silently drop `config.styles`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `epub-import`: `--styles` records the book's stylesheets.
- `epub-export`: listed stylesheets are linked from every page.
- `reader-site`: listed stylesheets style the article, confined to it.
- `book-loading`: saving keeps `book.json` keys other than metadata.

## Impact

- New runtime dependency: `postcss` (pinned 8.5.34) to parse and rewrite untrusted CSS.
- `src/formats/epub/import.js`, `src/cli.js`, `src/formats/epub/xhtml.js` and `export.js`,
  `src/formats/site/export.js` and `page.js`, `viewer/Shell.svelte`, `src/core/io.js`.
- Limitation: the import turns pages into Markdown and drops class attributes, so class-based
  publisher rules match nothing; element rules (`p`, `h1`, `img`…) and `@font-face` carry over.
