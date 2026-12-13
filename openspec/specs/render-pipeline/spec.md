# render-pipeline Specification

## Purpose

The single Markdown renderer shared by every output (site and EPUB): GitHub-flavoured Markdown, heading anchors, link and image resolution, inline SVG, optional Mermaid diagrams, and sanitised output.

## Requirements

### Requirement: Single renderer for all targets

Markdown SHALL be rendered by one pipeline, parameterised by target (`epub` | `site`).
The targets SHALL differ only in link and asset URL mapping and in document wrapping.

#### Scenario: Same structure for both targets

- **GIVEN** a page with headings, a table, a code block and an image
- **WHEN** it is rendered for `epub` and for `site`
- **THEN** the HAST trees are equal once link/asset URLs are normalised

### Requirement: Heading anchors

Every heading SHALL get a unique, stable, slugified `id`. Duplicate headings on the
same page get `-1`, `-2` suffixes.

#### Scenario: Deep link

- **GIVEN** `## Data Flow` in `01-overview.md`
- **THEN** the rendered heading has `id="data-flow"` and appears in `headings[]`

### Requirement: Internal link rewriting

Relative links to `.md` files SHALL be rewritten to the target's route and keep their
fragment. Links to missing files or missing fragments SHALL be reported as broken.

#### Scenario: Cross-document link on the site

- **GIVEN** `[see](02-architecture/01-data-flow.md#queues)`, where the target has `## Queues`
- **WHEN** rendered for `site`
- **THEN** the href is `/02-architecture/01-data-flow/#queues`

#### Scenario: Broken link reported

- **GIVEN** `[x](missing.md)`
- **THEN** the render result lists `{ from: '01-overview', href: 'missing.md', reason: 'file-not-found' }`

### Requirement: SVG support

SVG images SHALL be rendered by reference (`<img>`) by default, and inline when
`{inline}` is set on the image or `svg: inline` is set in front matter. Referenced SVGs
SHALL be included as assets.

#### Scenario: Inline SVG is searchable and styleable

- **GIVEN** `![Flow](diagram.svg){inline}`
- **THEN** the output contains the `<svg>` element with its `<text>` nodes and `role="img"`
  plus `aria-label="Flow"`

### Requirement: Sanitised output

Rendered HTML and inline SVG SHALL be free of script execution vectors: `<script>`,
`on*` attributes, `javascript:` URLs, `<foreignObject>`, and external `<use>` references.

#### Scenario: Malicious SVG

- **GIVEN** an SVG containing `<script>` and `onload="alert(1)"`
- **WHEN** it is rendered inline
- **THEN** neither the script element nor the onload attribute is in the output

### Requirement: Story directives on emaki pages

The renderer SHALL parse `scene`, `layer` and `choice` container directives only on pages whose
front matter sets `layout: emaki`, and SHALL render them as sanitised semantic HTML
(`<section class="emaki-scene" id>`, `div.emaki-layer`, `div.emaki-choice`). On other pages,
directive syntax SHALL stay plain text.

#### Scenario: Scene on an emaki page

- **GIVEN** an emaki page with `:::scene{#dawn bg=dawn.svg}`
- **WHEN** it is rendered for the site
- **THEN** the page has `<section class="emaki-scene" id="dawn">` whose background is the
  sanitised, inlined `dawn.svg`, and the renderer lists the scene

#### Scenario: Directive text on an ordinary page

- **GIVEN** a page without `layout: emaki` containing `:::scene{#dawn}`
- **WHEN** it is rendered
- **THEN** the text is kept as written and no scene is produced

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
