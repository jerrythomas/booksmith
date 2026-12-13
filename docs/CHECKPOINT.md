# Checkpoint

**Slice:** `m5-emaki-stories` (OpenSpec change), branch `feat/m5-emaki`

## Done (5/7 tasks)

- Design written; directive syntax is standard `remark-directive` 4.0.0 (`:::scene{#id}`,
  `::::scene` around layers); directives parsed only on `layout: emaki` pages
- Render: `src/render/emaki.js` — scenes/layers/choices → sanitised sections, inlined
  background, `[[id]]` links, scene list; scene ids in the link index
- Site: full-width horizontal track (`viewer/emaki.css`), minimap, `viewer/emaki.js` (wheel,
  ← → PageUp PageDown, hash, glides; lazy chunk)
- Motion: scroll-driven reveals / fade / parallax, IntersectionObserver fallback, off under
  reduced motion
- Choices and `[[scene]]` jumps tested by pointer and keyboard
- Lightbox now lazy (entry bundle 140.6 KB, under its 140 KiB budget)

## Next

Task 6: EPUB fallback — split emaki pages per scene, rewrite scene links, epubcheck.
Then task 7: `examples/emaki-story/` + Playwright walk-through; perf trace; docs.

## Open questions

- Class-based publisher CSS (Calibre) matches nothing after import
- CI on checkout@v3 / setup-node@v3; Mermaid render unverified
- `spec/docs.spec.js` README test can time out (5 s) under full-suite load

## Known broken

None.
