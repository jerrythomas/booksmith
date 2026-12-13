# Checkpoint

**Slice:** M7–M9 plan complete. Branch `chore/archive-m9` archives
`m9-emaki-json-and-epub-motion` (PR #18 merged into develop)

## Done

- M7 reading options (PR #16), M8 figures and JSON charts (PR #17), M9 JSON emaki, chart scenes
  and CSS-only EPUB motion (PR #18): all merged, M7 and M8 archived
- M9 archived: specs `emaki` (+2 requirements) and `epub-export` (+1) synced; `openspec validate
  --specs` 11/11
- Rokkit heatmap scale problem raised upstream: sensei-hq/rokkit#229

## Next

```
gh pr create --base develop   # archive PR for chore/archive-m9; merge on green
```

## Open questions

- Apple Books itself not checked (WebKit stand-in passes); a manual look is the author's
- Rokkit FacetPlot bars start at the data minimum (Booksmith draws facets itself); not yet raised
- Two tests (README docs, re-anchoring) can time out at 5 s under full-suite load
- CI still uses actions/checkout@v3

## Known broken

None.
