# reader-site Specification

## Purpose

The static reading site built from a book folder: every page prerendered with its table of contents, outline, breadcrumb and prev/next, readable without JavaScript, enhanced in the browser with themes, keyboard navigation and a diagram lightbox, and served with live reload while writing.

## Requirements

### Requirement: Static site build

`booksmith build <folder> --site <dir>` SHALL write one prerendered HTML page per content
item, at its site route, plus copied assets, `nav.json`, the search index and the viewer bundle.

#### Scenario: Design docs to site

- **GIVEN** the `design-docs` fixture
- **WHEN** `build --site dist` runs
- **THEN** `dist/02-architecture/01-data-flow/index.html` exists and contains the rendered article
- **AND** `dist/02-architecture/diagram.svg` exists

### Requirement: Navigable table of contents

Every page SHALL show the full nav tree with the current page expanded and marked
`aria-current="page"`, an outline of the page's headings, and prev/next links that follow
nav order.

#### Scenario: Prev/next follow reading order

- **GIVEN** nav order Overview → Architecture → Data Flow
- **WHEN** viewing Architecture
- **THEN** "Previous" links to Overview and "Next" links to Data Flow

### Requirement: Deep links

A URL `<route>#<headingId>` SHALL open the page scrolled to that heading and highlight
it in the outline.

#### Scenario: Open a heading by URL

- **WHEN** the reader opens `/02-architecture/01-data-flow/#queues`
- **THEN** the `Queues` heading is scrolled into view
- **AND** the outline entry for `Queues` is marked current

### Requirement: Works without JavaScript

Article content, TOC and prev/next SHALL be present in the static HTML. JavaScript only
enhances them.

#### Scenario: JavaScript disabled

- **GIVEN** a built page loaded with scripts disabled
- **THEN** the article body, the TOC links and the prev/next links are present and navigable

### Requirement: Diagram lightbox

Diagrams in an article (inline SVG and SVG images) SHALL open in a lightbox where the reader can
zoom and pan, by pointer and by keyboard. Closing it SHALL return focus to the diagram.

#### Scenario: Zoom and pan a diagram

- **GIVEN** the Data Flow page with its service diagram
- **WHEN** the reader clicks the diagram, or focuses it and presses Enter
- **THEN** a dialog named after the diagram shows it
- **AND** the wheel or `+`/`-` zoom it, dragging or the arrow keys pan it, and `0` resets it

#### Scenario: Close returns to the page

- **GIVEN** a diagram open in the lightbox
- **WHEN** the reader presses Escape
- **THEN** the dialog closes and focus is back on the diagram

### Requirement: Live preview server

`booksmith serve <folder>` SHALL serve the site at `http://127.0.0.1:<port>`, rebuild the
affected pages when files change, and notify open pages to reload over SSE.

#### Scenario: Edit triggers reload

- **GIVEN** `serve` is running and a browser has `01-overview` open
- **WHEN** `01-overview.md` is saved with a new paragraph
- **THEN** within 1 s the page shows the new paragraph without a manual refresh

#### Scenario: Path traversal is refused

- **WHEN** `GET /../../etc/passwd` is requested
- **THEN** the response is 404

### Requirement: Every page has a title heading

The reading site SHALL show the page's title as its top-level heading when the rendered page
has no `h1` of its own, and SHALL NOT add one when it does. The added heading SHALL sit outside
the article, so annotation anchors into the article's text do not move.

#### Scenario: Page whose chapter title is an image

- **GIVEN** a page titled "Chapter One" whose content starts with an image and has no `h1`
- **WHEN** the site is built
- **THEN** the page shows one `h1` reading "Chapter One", before the article

#### Scenario: Page with its own heading

- **GIVEN** a page whose content starts with `# Architecture`
- **WHEN** the site is built
- **THEN** the page has exactly one `h1`, the one from its content

### Requirement: Book stylesheets style the content only

When `config.styles` lists stylesheets, the site build SHALL write one generated stylesheet that
every page links after the viewer's, in which every rule is confined to the page's article:
`html`, `body` and `:root` rules SHALL apply to the article itself, relative `url()`s SHALL be
resolved against their stylesheet into site paths, and remote URLs and `@import` rules SHALL be
dropped. Listed paths that are not stylesheets inside the book SHALL be skipped with a warning.

#### Scenario: Body font reaches the text, not the chrome

- **GIVEN** a listed stylesheet with `body { font-family: "Book Serif" }` and `p { text-indent: 1em }`
- **WHEN** the site is built
- **THEN** the article's text uses "Book Serif" and its paragraphs are indented
- **AND** the header, table of contents and outline keep the viewer's styles

#### Scenario: Fonts resolve, remote loads are dropped

- **GIVEN** `assets/Styles/main.css` with `src: url(../Fonts/a.ttf)` and `url(https://example.com/x.png)`
- **WHEN** the site is built
- **THEN** the generated stylesheet refers to `/assets/Fonts/a.ttf` and not to `example.com`

#### Scenario: No styles listed

- **GIVEN** a book without `config.styles`
- **WHEN** the site is built
- **THEN** pages link only the viewer's stylesheet
