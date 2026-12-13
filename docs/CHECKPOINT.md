# Checkpoint

**Slice:** `m8-figures-and-charts` (OpenSpec change), branch `feat/m8-figures-and-charts`
(also carries the M7 archive commit)

## Done (6/6 tasks)

- Chart renderer: `@rokkit/chart` (dev dep, bundled as `src/assets/viewer/chart.js`) run in an
  isolated jsdom VM context; static SVG, styles inlined from the chart CSS, chrome in currentColor
- ` ```chart ` blocks: JSON spec, inline / CSV / JSON data, fallback table + warning (`validate`)
- Figures and tables numbered per chapter; `@fig:` / `@tbl:` references for site and EPUB
- Pies and radars without cartesian axes; small multiples on shared scales, one composed SVG
- EPUB fixes: table alignment as style, valid media types for every asset; sanitiser keeps dashes
- Sample `examples/report` (10 charts); epubcheck 0 errors; 780 unit, 97 Playwright; lint baseline

## Next

```
git push -u origin feat/m8-figures-and-charts && gh pr create --base develop
# merge on green, archive m8-figures-and-charts; then M9 design + tasks (JSON emaki, EPUB motion)
```

## Open questions

- Rokkit treats numeric-looking strings as numbers on heatmap axes (worth raising upstream)
- Interactive charts on the site (tooltips) are out of scope for M8
- `spec/docs.spec.js` README test can time out (5 s) under full-suite load

## Known broken

None.
