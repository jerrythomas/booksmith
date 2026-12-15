# Checkpoint

**Slice:** small multiples through Rokkit's FacetPlot, branch `refactor/rokkit-facetplot`
(local, not pushed). No active OpenSpec change; M0–M9 done and archived.

## Done

- Rokkit fix for sensei-hq/rokkit#237 in PR sensei-hq/rokkit#238: FacetPlot takes the full spec
  and Plot props (axes, animate, …); stacked facets scale to the tallest stack; spec.xType honoured
- Guard test: stacked small multiples stack (one column per month, segments one on another);
  passes on the current drawing and on FacetPlot
- viewer/Chart.svelte draws facets with FacetPlot (≈60 lines removed)
- On the patched dist: 809 unit, 101 Playwright; lint at baseline (0 errors, 8 warnings)

## Remaining

- Merge rokkit#238, release Rokkit (1.16.4), bump all seven @rokkit packages here, push, open PR

```
gh pr checks 238 -R sensei-hq/rokkit --watch   # then merge + release; then bun add @rokkit/*@<new>
```

## Open questions

- Apple Books itself not checked (WebKit stand-in passes): export examples/data-story and open it
- Next milestone not yet chosen

## Known broken

- node_modules/@rokkit/chart/dist carries the patched FacetPlot files (overlay for local testing);
  `bun install --force` restores 1.16.3. On 1.16.3 this branch fails 3 chart tests by design.
