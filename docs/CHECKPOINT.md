# Checkpoint

**Slice:** none active. develop at `be08c9c` (PR #20 merged); no open OpenSpec changes.
M0–M9 done and archived; book-styles and imported-pages-polish archived.

## Done

- M7 reading options (#16), M8 figures and JSON charts (#17), M9 JSON emaki, chart scenes and
  CSS-only EPUB motion (#18); all archived (#19)
- Test speedups: README spec spawns the CLI once, re-anchoring corpus renders each edited page once;
  806 unit tests stable across repeated full runs; 101 Playwright (Chromium + WebKit)
- CI on Node 24 with checkout v7.0.1 / setup-node v7.1.0 pinned by SHA (#20)
- Rokkit issues raised: heatmap scale sensei-hq/rokkit#229, facet baseline sensei-hq/rokkit#230

## Next

```
git checkout develop && git pull --ff-only
OPENSPEC_TELEMETRY=0 openspec list   # then propose the next milestone (openspec-propose)
```

## Open questions

- Apple Books itself not checked (WebKit stand-in passes): export examples/data-story and open it
- When Rokkit ships #229/#230: drop the README heatmap label note and Booksmith's own facet
  drawing (viewer/Chart.svelte, composePanels in src/render/charts.js); bump @rokkit/chart
- Next milestone not yet chosen

## Known broken

None.
