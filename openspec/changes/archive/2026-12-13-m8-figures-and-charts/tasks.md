# M8 tasks

- [x] 1 Spec + impl chart renderer: `chart.js` bundle (build-viewer), `src/render/charts.js` running it in an isolated jsdom context; static SVG with chrome in `currentColor`, sanitised; add `@rokkit/chart` 1.16.2
- [x] 2 Spec + impl ` ```chart ` blocks in the pipeline: JSON spec, inline or CSV/JSON file data (checked like images), figure output, fallback (caption + data table) with a render warning
- [x] 3 Spec + impl figures: `{#fig:id}` on images, chart and Mermaid blocks; `Table: … {#tbl:id}` captions; per-chapter numbering from the whole book
- [x] 4 Spec + impl references `@fig:` / `@tbl:` across pages for site and EPUB; unknown ids reported as broken links (and by `validate`)
- [x] 5 Spec + impl EPUB: chart pages declare SVG; epubcheck clean; charts follow the reading theme on the site (light, sepia, dark)
- [x] 6 Sample report in `examples/report/` (ten charts, figures, tables, references); docs; success measure (epubcheck, references, time per chart)

## Success measure (checked 2026-12-13)

- `examples/report`: ten charts (bar, line + points, area, stacked bar, scatter, box, heatmap, pie,
  radar, small multiples), an image figure and two tables; validates with no warnings; every chart
  draws visible marks (`spec/examples/report.spec.js`)
- epubcheck: 0 errors for the sample report and the charts fixture (`spec/formats/epub/epubcheck.spec.js`)
- References resolve in both outputs: site routes and XHTML files, across chapters; unknown ids are
  reported as broken links and by `validate`
- Time per chart: about 30–70 ms after a one-time ~180 ms load of the renderer; the sample's ten
  charts render well under the 200 ms each budget (asserted in the sample test)
- On the site the charts' axes and labels take the text colour in light, sepia and dark
  (`e2e/charts.e2e.js`); checked by eye in all three
- Found and fixed along the way: EPUB table alignment (`align` invalid), assets of unknown kinds
  getting an invalid media type, the sanitiser dropping `stroke-dasharray`, the chart sandbox
  printing to the console, Rokkit's facet scale leaving the smallest bar empty (Booksmith draws
  small multiples itself), and Rokkit treating numeric-looking strings as numbers on heatmap axes
  (documented; sample uses labels)
