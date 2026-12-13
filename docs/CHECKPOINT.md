# Checkpoint

**Slice:** `m9-emaki-json-and-epub-motion` (OpenSpec change), branch
`feat/m9-emaki-json-and-epub-motion` (also carries the M8 archive commit)

## Done (4/4 tasks)

- JSON stories (`emaki: story.json`): published schema `src/assets/emaki.schema.json`, path-named
  validation, expansion to directives inside the renderer (`src/render/emaki-json.js`)
- Charts in scenes and layers build up mark by mark (`data-reveal-step`, site stagger CSS)
- EPUB motion, CSS only: `_booksmith/emaki.css` (`src/formats/epub/emaki-style.js`)
- `isEmaki` covers JSON stories (site layout, EPUB scene pages); README front-matter title names a book
- Samples: `spec/fixtures/emaki-json` (identical twin), `examples/data-story`; WebKit motion e2e
- 805 unit, 101 Playwright; lint at baseline; CI installs WebKit

## Next

```
git push -u origin feat/m9-emaki-json-and-epub-motion && gh pr create --base develop
# merge on green, archive m9-emaki-json-and-epub-motion
```

## Open questions

- Apple Books itself not checked (WebKit stand-in passes); a manual look is the author's
- Rokkit treats numeric-looking strings as numbers on heatmap axes (worth raising upstream)
- Two tests (README docs, re-anchoring) can time out at 5 s under full-suite load

## Known broken

None.
