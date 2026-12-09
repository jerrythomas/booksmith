# cli — delta

## ADDED Requirements

### Requirement: Review commands

`booksmith review export [folder] [--status <status>] [--format md|json] [--output <file>]`
SHALL write the review packet for the folder's annotations (default: every status, Markdown,
stdout). `booksmith review list [folder]` SHALL print one line per annotation with its short
id, status, kind, page and the start of its body, followed by a count per status. Orphaned
annotations SHALL be included and marked `orphaned`.

#### Scenario: Export open annotations as JSON

- **GIVEN** a book with open and resolved annotations
- **WHEN** `booksmith review export <folder> --status open --format json` runs
- **THEN** it exits 0 and prints a JSON packet containing only the open annotations

#### Scenario: List annotations

- **WHEN** `booksmith review list <folder>` runs on a book with one orphaned annotation
- **THEN** that annotation's line is marked `orphaned` and the totals count it
