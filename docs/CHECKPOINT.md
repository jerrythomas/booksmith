# Checkpoint

**Slice:** `book-styles` — merged (PR #12) and archived (`2026-12-12-book-styles`)

## Done

- `config.styles` switch + `booksmith import --styles`; EPUB pages link the sheets; the site
  confines them to `.booksmith-book` (`_booksmith/book.css`)
- Saving keeps `book.json` keys other than metadata
- Delta specs merged into book-loading, epub-export, epub-import, reader-site; specs validate

## Next

```
gh pr create --base develop   # chore/archive-book-styles, merge on green
```

Then M5 emaki stories (0/7): `openspec-apply-change` on the M5 change.

## Open questions

- Class-based publisher CSS (Calibre `.calibreN`) matches nothing after import; keeping classes
  through Markdown would need a different page format
- CI still on checkout@v3 / setup-node@v3; Mermaid render unverified; entry bundle near 140 KB

## Known broken

None.
