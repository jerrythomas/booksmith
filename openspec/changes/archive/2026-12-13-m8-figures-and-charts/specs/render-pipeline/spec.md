# render-pipeline — delta

## ADDED Requirements

### Requirement: JSON charts rendered at build time

A fenced `chart` block holding a JSON chart specification SHALL be rendered at build time to a
static, sanitised inline SVG with no script, using inline data or a CSV or JSON file of the book.
The chart's axes, grid and labels SHALL use the text colour. A block that cannot be rendered SHALL
be replaced by its caption and data and reported as a warning without failing the build.

#### Scenario: Bar chart from a CSV file

- **GIVEN** a chart block with `data: "data/sales.csv"`, `x: "month"`, `y: "sales"` and a bar geom
- **WHEN** the page is rendered for the site or the EPUB
- **THEN** the page contains an inline SVG with one bar per row and no script

#### Scenario: Broken chart

- **GIVEN** a chart block whose JSON does not parse
- **WHEN** the book is built
- **THEN** the build succeeds, the block shows its caption, and a render warning names the page

### Requirement: Numbered figures, tables and references

Images, charts and diagrams given an id (`{#fig:id}`) SHALL become figures with captions numbered
per chapter (`Figure 3.2`); tables captioned with `Table: … {#tbl:id}` SHALL be numbered the same
way. A reference `@fig:id` or `@tbl:id` SHALL become a link labelled with the number, across pages,
and an unknown id SHALL be reported as a broken link.

#### Scenario: Reference to a figure in another chapter

- **GIVEN** chapter 3 has `![Harbour](map.svg){#fig:map}` as its second figure and chapter 1 says
  "see @fig:map"
- **WHEN** both pages are rendered
- **THEN** chapter 1 links "Figure 3.2" to the figure, whose caption reads "Figure 3.2 Harbour"

#### Scenario: Images without an id stay images

- **GIVEN** an imported page with `![ornament](flourish.png)`
- **WHEN** it is rendered
- **THEN** it is not turned into a numbered figure
