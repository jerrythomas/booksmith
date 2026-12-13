# Checkpoint

**Slice:** `m5-emaki-stories` (OpenSpec change), branch `feat/m5-emaki`

## Done (7/7 tasks)

- Directives (`remark-directive` 4.0.0) on `layout: emaki` pages only: scenes, layers,
  choices, `[[id]]` → sanitised sections (`src/render/emaki.js`)
- Site: full-width horizontal track, minimap, wheel / ← → / PageUp PageDown / hash / glides
  (`viewer/emaki.js`, lazy chunk), reveals + parallax, off under reduced motion
- EPUB: one page per scene, links follow the scenes (`src/formats/epub/scenes.js`)
- Sample `examples/emaki-story` (10 scenes, original art); keyboard walk-through e2e
- Success measure recorded in tasks.md: epubcheck 0/0, keyboard, reduced motion, 60 fps
- Lightbox lazy (entry 140.6 KB); 708 unit, 59 Playwright; lint at baseline

## Next

```
git push -u origin feat/m5-emaki && gh pr create --base develop
# merge on green, then: openspec-archive-change m5-emaki-stories
```

## Open questions

- Layers are a fixed fifth of the track wide (SVGs with only a viewBox have no size)
- Annotations on emaki pages were not exercised beyond the shared article
- `spec/docs.spec.js` README test can time out (5 s) under full-suite load
- CI on checkout@v3 / setup-node@v3; Mermaid render unverified

## Known broken

None.
