# Design

## Where the switch lives

`config.styles` in `book.json`, an array of book-relative paths. Config (not metadata) because it
is a build choice, not a fact about the book. Paths that are not `.css` files of the book are
reported as validation warnings and skipped, never read from outside the book folder.

## EPUB

Each page gets `<link rel="stylesheet" type="text/css" href="…"/>` per stylesheet, relative to
that page's folder. Reading systems already expect publisher CSS, so the files are linked as-is.

## Site: confining untrusted CSS

Publisher CSS written for a whole page (`body { margin: 5% }`, `p { font-size: 1.1em }`) would
restyle the reader's chrome. The build parses each stylesheet with postcss and writes
`_booksmith/book.css`:

- every style rule's selectors are prefixed with `.booksmith-book` (a class on the article);
  a leading `html`, `body` or `:root` compound becomes `.booksmith-book` itself, so body fonts
  still reach the text;
- rules inside `@keyframes` are left alone; `@media`/`@supports` keep their rules, prefixed;
- `url()`s are resolved against the stylesheet's own folder into absolute site paths
  (`/assets/Fonts/x.ttf`); remote and protocol-relative URLs, and every `@import`, are dropped,
  so the site never fetches anything from outside the book;
- the generated file is linked after `viewer.css` with a content-hash version, like the viewer.

Prefixing (rather than `@scope`) is supported everywhere and gives book rules one class of extra
specificity, so they win over the viewer's prose defaults where they speak.

## Saving

`configText` keeps every key of the `book.json` that was read, replacing only `metadata` (and
`id`); a book that was not loaded (an import) writes its `config` when it has one.
