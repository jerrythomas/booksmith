# epub-export Specification

## Purpose

Packaging a Book as an EPUB 3 file that conforms to the specification: XHTML content, a valid package document, assets read safely from the book folder, and output written exactly where requested.

## Requirements

### Requirement: Markdown content is converted to XHTML

The EPUB exporter SHALL render every Markdown content item to a well-formed XHTML 1.1
document and package it with an `.xhtml` extension. It SHALL NOT package Markdown source.

#### Scenario: Markdown chapter becomes XHTML

- **GIVEN** a book loaded from `spec/fixtures/minimal`
- **WHEN** it is exported to `out/min.epub`
- **THEN** the archive contains `contents/01-preface.xhtml` with an `<h1>Preface</h1>`
- **AND** the archive contains no entry ending in `.md`
- **AND** the manifest item for it has `media-type="application/xhtml+xml"`

### Requirement: Assets resolve against the book source folder

The exporter SHALL read any asset that has no in-memory content from `book.source`
(the folder the book was loaded from), regardless of the process cwd.

#### Scenario: Export from a different cwd

- **GIVEN** cwd is the repository root and the book was loaded from `spec/fixtures/minimal`
- **WHEN** the book is exported
- **THEN** `style.css` is read from `spec/fixtures/minimal/style.css` and included

### Requirement: Output path is the exact destination

`exportBook(book, dest)` SHALL write the EPUB to `dest`, creating parent folders, and
SHALL return `dest`.

#### Scenario: Destination is a file path

- **WHEN** a book is exported to `tmp/a/b.epub`
- **THEN** `tmp/a/b.epub` is a regular file and no directory named `b.epub` exists

### Requirement: Valid package document

The OPF SHALL give every manifest item a unique XML-name id, SHALL emit exactly one
`dcterms:modified` in `CCYY-MM-DDThh:mm:ssZ` form, and SHALL map `.svg` → `image/svg+xml`,
`.gif` → `image/gif` and `.webp` → `image/webp`.

#### Scenario: epubcheck passes

- **GIVEN** the exported `spec/fixtures/minimal` EPUB
- **WHEN** `epubcheck` runs on it
- **THEN** it reports 0 errors

### Requirement: Content is rendered by the shared renderer

The EPUB exporter SHALL render every page with the shared render pipeline's EPUB target, so EPUB
output has the same heading ids, link rewriting, image handling and sanitisation as the site.

#### Scenario: Raw HTML is sanitised

- **GIVEN** a page containing `<script>alert(1)</script><b onclick="x()">b</b>`
- **WHEN** the book is exported
- **THEN** the page's XHTML contains `<b>b</b>` and no script or event handler

### Requirement: Navigation follows the book's nav tree

`toc.xhtml` SHALL mirror `book.nav`: nested sections become nested lists, and a section without
its own page is a `<span>` heading over its list.

#### Scenario: Nested section

- **GIVEN** the design-docs fixture
- **WHEN** it is exported
- **THEN** the Architecture entry links to `02-architecture/README.xhtml` and contains a nested entry for `02-architecture/01-data-flow.xhtml`

### Requirement: Inline SVG is declared

Pages containing inline SVG SHALL be declared with `properties="svg"` in the manifest, and every
inline `<svg>` SHALL carry the SVG namespace.

#### Scenario: Data-flow page with an inline diagram

- **WHEN** the design-docs fixture is exported
- **THEN** `02-architecture/01-data-flow.xhtml` contains `<svg xmlns="http://www.w3.org/2000/svg"` and its manifest item has `properties="svg"`

### Requirement: No dangling references

In the EPUB, a link to a missing target SHALL be rendered as its text and a missing image as its
alt text, so the package stays valid; both remain reported by validation.

#### Scenario: Broken link becomes text

- **GIVEN** `01-overview.md` links to the missing `archive.md`
- **WHEN** the book is exported
- **THEN** `01-overview.xhtml` contains the link text and no `href` to `archive`, and epubcheck reports 0 errors

### Requirement: Book stylesheets are linked

When `config.styles` lists stylesheets, every XHTML page SHALL link each of them, in order, by a
path relative to that page. Without `config.styles` pages SHALL link no stylesheet.

#### Scenario: Page in a folder

- **GIVEN** `config.styles` is `["assets/Styles/main.css"]` and a page `02-part/01-one.md`
- **WHEN** the EPUB is built
- **THEN** that page's head links `../assets/Styles/main.css`

### Requirement: Figures and charts in the EPUB

Charts, figures, tables and their references SHALL appear in the EPUB as inline SVG, `figure` and
`figcaption` elements and links to the content document holding the target, and the package SHALL
pass epubcheck.

#### Scenario: Sample report in EPUB

- **GIVEN** the sample report with ten charts and cross references
- **WHEN** it is exported to EPUB
- **THEN** epubcheck reports no errors and every reference links to its figure

### Requirement: Motion in EPUB emaki pages without scripts

EPUB pages of emaki stories SHALL animate their reveals, fading scenes and layers with CSS only
when the page opens, SHALL show every element at rest in readers without CSS animation or with
reduced motion, and SHALL contain no script.

#### Scenario: Reveals in a WebKit reader

- **GIVEN** an exported emaki story opened in a WebKit-based reader that allows motion
- **WHEN** a scene's page opens
- **THEN** its marked art and chart marks animate in, and with reduced motion nothing animates
