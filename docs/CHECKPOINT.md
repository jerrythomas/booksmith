# Checkpoint

**Slice:** Rokkit 1.16.3 upgrade, branch `chore/rokkit-1.16.3` (PR open; carries the #21
checkpoint commit). No active OpenSpec change; M0–M9 done and archived.

## Done

- All seven @rokkit packages at 1.16.3: an agreed exception to the two-week pin rule (own
  library, one day old, carries the fixes for sensei-hq/rokkit#229 and #230)
- Number-like labels (`06`) are chart categories: a heatmap of hours draws every cell; README note
  on heatmap labels removed
- Facets stay drawn by Booksmith (viewer/Chart.svelte): FacetPlot passes panels only x/y/color/
  geoms, so `stack` and other spec options would be lost. Found and fixed: stacked facets were
  scaled to single values, cutting bars off above the panel; now scaled to stacked totals
- 808 unit, 101 Playwright (Chromium + WebKit); lint at baseline (0 errors, 8 warnings)

## Next

```
gh pr checks <this PR> --watch   # merge on green; then choose the next milestone (openspec-propose)
```

## Open questions

- Apple Books itself not checked (WebKit stand-in passes): export examples/data-story and open it
- Rokkit FacetPlot could forward the full spec (stack, axes, animate) — worth an upstream issue
- Next milestone not yet chosen

## Known broken

None.
