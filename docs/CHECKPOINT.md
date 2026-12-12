# Checkpoint

**Slice:** `book-styles` (OpenSpec change), branch `feat/book-styles`

## Done (11/11 tasks)

- Saving keeps `book.json` keys other than metadata (config survived nothing before)
- `booksmith import --styles` → `config.styles` lists the EPUB's stylesheets (manifest order)
- `bookStyles(book)` + validation warnings for entries that are not CSS assets of the book
- EPUB: every page links the listed stylesheets, relative to its folder
- Site: `src/formats/site/styles.js` confines each sheet to `.booksmith-book` (the article) with
  postcss 8.5.34; html/body/:root → the article; urls → `/assets/…`; remote urls, `@import`,
  `@charset`, `@page`, `@namespace` dropped; written as `_booksmith/book.css?v=<hash>`
- Unparseable sheets skipped via `onWarning` (printed by `build` and `serve`)
- Verified on Heartless and Duke of Pleasure in Chromium; README + CHANGELOG
- 685 unit, 41 Playwright pass; lint at baseline (0 errors, 8 warnings)

## Next

```
git push -u origin feat/book-styles && gh pr create --base develop
# merge on green, then: openspec-archive-change book-styles
```

Then M5 emaki stories (0/7).

## Open questions

- Class-based publisher CSS (Calibre `.calibreN`) matches nothing after import; keeping classes
  through Markdown would need a different page format
- CI still on checkout@v3 / setup-node@v3; Mermaid render unverified; entry bundle near 140 KB

## Known broken

None.
