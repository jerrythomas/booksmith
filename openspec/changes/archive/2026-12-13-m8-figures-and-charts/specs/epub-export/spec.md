# epub-export — delta

## ADDED Requirements

### Requirement: Figures and charts in the EPUB

Charts, figures, tables and their references SHALL appear in the EPUB as inline SVG, `figure` and
`figcaption` elements and links to the content document holding the target, and the package SHALL
pass epubcheck.

#### Scenario: Sample report in EPUB

- **GIVEN** the sample report with ten charts and cross references
- **WHEN** it is exported to EPUB
- **THEN** epubcheck reports no errors and every reference links to its figure
