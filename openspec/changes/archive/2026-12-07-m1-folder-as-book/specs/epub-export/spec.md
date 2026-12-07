# epub-export — delta

## ADDED Requirements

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
