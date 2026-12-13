# M8 design — figures and JSON charts

## Charts: rendered once, at build time, to static SVG

`@rokkit/chart` (1.16.2, pinned) draws charts as Svelte components whose marks register in
`onMount`, so server rendering alone leaves the axes without bars (checked). Mounted with
Svelte's client runtime inside jsdom, the same spec yields the complete SVG (checked: bars,
axes, labels, no script).

- **Renderer bundle**: `scripts/build-viewer.js` also builds `src/assets/viewer/chart.js`, an
  IIFE (client-compiled Svelte, `@rokkit/chart`, d3, CSS injected) exposing
  `booksmithChart.render(target, { spec, data, width, height })`. Prebuilt like the viewer, so
  installed copies need no compiler.
- **Isolation**: `src/render/charts.js` runs the bundle in a jsdom window through jsdom's own VM
  context (`runScripts: 'outside-only'`, `getInternalVMContext()`), never on Node's globals. One
  window per renderer, created on first use; each chart gets a fresh mount and unmount.
  Synchronous, so it fits the existing `runSync` pipeline.
- **Static output**: animation off, explicit width/height (default 640 × 400, viewBox kept so it
  scales). The chart's chrome (axes, grid, tick labels, legend text) is rewritten to
  `currentColor` with opacity, so it follows the page's ink in light, sepia and dark themes and the
  reader's colours in an EPUB; data marks keep the palette colours as presentation attributes.
  Component `class`es and the injected `<style>` are dropped — the SVG needs no stylesheet.
- **Safety**: the SVG goes through the M1 sanitiser (`sanitizeNode`, unique id prefix, internal
  references re-pointed as for inline SVG images) before it reaches any output.
- **Speed**: the jsdom window and bundle load once per build (~100 ms); each chart is one mount.

## Chart blocks

````markdown
```chart {#fig:sales}
{ "caption": "Monthly sales", "data": "data/sales.csv",
  "x": "month", "y": "sales", "geoms": [{ "type": "bar" }] }
```
````

- The block is JSON: Rokkit `PlotSpec` fields (`x`, `y`, `color`, `fill`, `geoms`, `facet`,
  `xLabel`, `yLabel`, `orientation`, `stack`, …) plus `caption`, `width`, `height` and `data`.
- `data` is an array of rows, or a book-relative `.csv` / `.json` file (checked like an image:
  outside the book or missing → broken link). CSV: header row, quoted fields, numbers typed.
- The fence meta (`{#fig:id}`) gives the figure an id; `caption` may also come from the meta.
- A block that does not parse, names missing data or fails to render becomes its caption plus a
  small data table (when there is data), and adds a `render` warning naming the page — the build
  never fails on a chart.

## Figures and tables

- **Figures are opt-in by id**, so imported books (whose images often carry alt text) do not grow
  numbered figures: `![Map of the harbour](map.svg){#fig:map}` (the existing `{inline}` marker may
  be combined: `{#fig:map inline}`), a ` ```chart {#fig:x}` block, or ` ```mermaid {#fig:x caption="…"}`.
  Each becomes `<figure id="fig-map">` with the picture and
  `<figcaption><span class="figure-label">Figure 3.2</span> Caption</figcaption>`.
- **Tables**: a paragraph `Table: Caption {#tbl:id}` right before a table captions it:
  `<table id="tbl-id"><caption>Table 3.1 Caption</caption>`.
- **Numbering per chapter**, bookdown style: `chapter.n`, where the chapter is the 1-based position
  of the page's top-level entry in `book.nav`, not counting the book's landing page; `n` counts
  figures (or tables) within that chapter in reading order. Numbers are assigned once per
  renderer from all pages (`indexFigures(book)`), so references across pages agree.
- **References**: `@fig:map` / `@tbl:id` in text become links whose text is the label
  ("Figure 3.2"), pointing at the figure on its page (site route or XHTML file + `#fig-map`).
  An unknown id stays as text and is reported as a broken link (`figure-not-found`).

## EPUB

Charts are inline SVG in XHTML (`properties="svg"` on their pages); figures are `<figure>` /
`<figcaption>`; references are ordinary links. epubcheck runs on the sample report.

## Out of scope

Interactive charts on the site (tooltips, legend filtering), chart animation (M9), equation
numbering, a list of figures page.
