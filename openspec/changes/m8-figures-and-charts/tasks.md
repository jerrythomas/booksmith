# M8 tasks

- [x] 1 Spec + impl chart renderer: `chart.js` bundle (build-viewer), `src/render/charts.js` running it in an isolated jsdom context; static SVG with chrome in `currentColor`, sanitised; add `@rokkit/chart` 1.16.2
- [x] 2 Spec + impl ` ```chart ` blocks in the pipeline: JSON spec, inline or CSV/JSON file data (checked like images), figure output, fallback (caption + data table) with a render warning
- [x] 3 Spec + impl figures: `{#fig:id}` on images, chart and Mermaid blocks; `Table: … {#tbl:id}` captions; per-chapter numbering from the whole book
- [ ] 4 Spec + impl references `@fig:` / `@tbl:` across pages for site and EPUB; unknown ids reported as broken links (and by `validate`)
- [ ] 5 Spec + impl EPUB: chart pages declare SVG; epubcheck clean; charts follow the reading theme on the site (light, sepia, dark)
- [ ] 6 Sample report in `examples/report/` (ten charts, figures, tables, references); docs; success measure (epubcheck, references, time per chart)
