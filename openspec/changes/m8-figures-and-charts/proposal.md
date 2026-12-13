# M8 — Figures and JSON charts

## Why

Technical books and reports need numbered, captioned figures that other text can refer to
(bookdown's `Figure 2.1`), and charts drawn from data rather than pasted as screenshots. The
reading site and the EPUB should show the same figures.

## What changes

- **Figures**: an image (or SVG, chart, Mermaid diagram) with a caption becomes a `<figure>` with
  `<figcaption>`, numbered per chapter (`Figure 3.2`). An id (`{#fig:map}`) makes it a target;
  `@fig:map` in the text becomes "Figure 3.2" linked to it, in the site and the EPUB. Tables with
  a caption are numbered the same way (`Table 3.1`).
- **JSON charts**: a fenced ` ```chart ` block holds a Rokkit chart spec (`x`, `y`, `geoms`,
  `color`, `facet`, labels, …) and either inline `data` or `data: "data/sales.csv"` (CSV or JSON
  from the book). It is rendered **at build time** to static SVG with `@rokkit/chart`, mounted in
  jsdom (a test run showed server rendering alone misses the marks), and inlined through the
  sanitiser like any SVG. The same SVG is used by the site and the EPUB, so every e-reader shows
  it; the site loads no chart script.
- The chart's colours come from its own stylesheet; they are inlined as presentation attributes so
  the SVG looks right without it (in EPUB readers and in dark/sepia themes, via `currentColor`
  and the theme tokens where the chart uses them).
- `booksmith validate` reports chart specs that do not parse, data files that are missing, and
  figure references that point nowhere.

## Impact

- Capabilities: `render-pipeline` (ADDED: figures, cross references, charts), `epub-export`
  (charts and figures in XHTML)
- New dependency: `@rokkit/chart` 1.16.2 (pinned; build time only), which brings d3 modules
- Charts render in jsdom during build; a chart that fails to render is replaced by its caption
  and data table, with a warning, never failing the build

## Success measure

A sample report with ten charts of different geoms builds for the site and EPUB; every chart's
SVG passes the sanitiser and epubcheck (0 errors); cross references resolve in both outputs;
build time per chart under 200 ms.
