# Checkpoint

**Slice:** small multiples through Rokkit's FacetPlot, branch `refactor/rokkit-facetplot`
(PR open). No active OpenSpec change; M0–M9 done and archived.

## Done

- Rokkit 1.16.4 released (sensei-hq/rokkit#238 fix, #239 release; #237 closed): FacetPlot takes
  the full spec and Plot props; stacked facets scale to the tallest stack; spec.xType honoured
- All seven @rokkit packages at 1.16.4 (own library, agreed exception to the two-week pin rule)
- viewer/Chart.svelte draws facets with FacetPlot (≈60 lines removed); guard test: stacked small
  multiples stack in every panel
- Repository moved to sensei-hq/booksmith: remote, package.json links and schema $id (PR #23)
- 809 unit, 101 Playwright (Chromium + WebKit); lint at baseline (0 errors, 8 warnings)

## Next

```
gh pr checks <this PR> --watch   # merge #23 and this PR on green; then move the folder to
                                 # ~/Developer/story-smith/booksmith; choose the next milestone
```

## Open questions

- Apple Books itself not checked (WebKit stand-in passes): export examples/data-story and open it
- Next milestone not yet chosen

## Known broken

None.
