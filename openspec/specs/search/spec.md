# search Specification

## Purpose

Full-text search across a book in the reading site: an index built at site-build time from heading sections (including text inside SVG diagrams), queried in the browser with ranked results that link to the matching section.

## Requirements

### Requirement: Section-level full-text search

The site SHALL include a client-side index with one entry per heading section. It
SHALL cover page title, section heading, body text, and the text inside inline SVGs.

#### Scenario: Find a section by body text

- **GIVEN** `01-data-flow.md` has `## Queues` whose body mentions "dead-letter"
- **WHEN** the reader searches `dead letter`
- **THEN** the first result is "Data Flow › Queues" and opening it navigates to `/02-architecture/01-data-flow/#queues`

#### Scenario: Find text inside a diagram

- **GIVEN** an inline SVG containing `<text>Ledger Service</text>`
- **WHEN** the reader searches `ledger`
- **THEN** the result points to the section that embeds that diagram

### Requirement: Keyboard access

Pressing `/` or `mod+k` SHALL open search. Arrow keys SHALL move through results, Enter
SHALL open a result, and Escape SHALL close the dialog.

#### Scenario: Search by keyboard only

- **WHEN** the reader presses `/`, types `queues`, presses ↓ then Enter
- **THEN** the second result's page opens at its heading
- **AND** pressing `/` then Escape closes the dialog and returns focus to the article
