## 1. Saving keeps book.json

- [x] 1.1 Test: a loaded book with `config` whose metadata changes saves with its `config` intact; an imported book with `config` writes it
- [x] 1.2 Keep the other `book.json` keys in `configText`

## 2. Import

- [x] 2.1 Test: `importEpub(file, { styles: true })` sets `config.styles` to the stylesheets under `assets/`, manifest order; without it there is no `config`
- [x] 2.2 Implement, and add `booksmith import --styles`

## 3. EPUB export

- [x] 3.1 Test: with `config.styles`, every XHTML page links each stylesheet relative to its folder; without, none
- [x] 3.2 Implement

## 4. Site

- [x] 4.1 Test the CSS confiner: prefixing, html/body/:root mapping, keyframes, media, url rewriting, remote url and @import dropped
- [x] 4.2 Implement it with postcss (pinned)
- [x] 4.3 Test: the site build writes `_booksmith/book.css` and links it, and the article carries the class; no link when there are no styles
- [x] 4.4 Implement; invalid style paths become validation warnings

## 5. Verify and document

- [x] 5.1 Re-import a real EPUB with `--styles`, build site and EPUB, check in a browser that the fonts apply to the text only
  - Heartless (Calibre): `config.styles` lists both sheets, every EPUB page links them, the site's
    book.css has 67 confined rules and `@font-face` urls at `/assets/fonts/…`; its rules are all
    class-based, so nothing matches on the site (the documented limitation)
  - Duke of Pleasure: element rules apply in Chromium — paragraphs `margin: 0`, `text-indent` 1.67em,
    h1 1.55em; header and TOC keep the viewer's styles, shell background identical to the plain
    build, every book.css rule starts with `.booksmith-book`, no console errors
- [x] 5.2 Docs (README, guide), CHANGELOG
