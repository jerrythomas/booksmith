# Checkpoint

**Slice:** `m7-reading-options` (OpenSpec change), branch `feat/m7-reading-options`

## Done (9/9 tasks)

- Plan for M7–M9 written (decisions: static SVG charts via @rokkit/chart in jsdom, CSS-only
  EPUB motion, paginated spreads, reading options first); M8/M9 have proposals only
- Reading settings model + validated persistence + book defaults (`src/formats/site/reading.js`)
- Pre-paint script in theme.js applies them before first paint (parity-tested with the model)
- Sepia Rokkit skin (washi palette); contrast ≥ AA in light/sepia/dark
- Reading panel (Rokkit Toggles) replaces the dark-mode button
- Text size / line width / serif face; ink headings; figures kept whole
- One-page and two-page layouts (`viewer/pages.js`, lazy `Pages.svelte`), deep links, outline
- Contents: wrapping, current page marked and in view; drawer in paged layouts
- Search and lightbox lazy; budget test counts eager chunks (123 KB)
- 733 unit, 93 Playwright; lint at baseline

## Next

```
gh pr create --base develop   # merge on green, archive m7-reading-options
```

Then M8 design + specs + tasks (figures and JSON charts), test-first.

## Open questions

- M8/M9 need design.md, specs and tasks before building
- `spec/docs.spec.js` README test can time out (5 s) under full-suite load
- CI on checkout@v3 / setup-node@v3; Mermaid render unverified

## Known broken

None.
