# cli — delta

## RENAMED Requirements

- FROM: `### Requirement: Build a folder into an EPUB`
- TO: `### Requirement: Build a folder into an EPUB or a reading site`

## MODIFIED Requirements

### Requirement: Build a folder into an EPUB or a reading site

`booksmith build [folder] [--epub <file>] [--site <dir>]` SHALL load the folder (default `.`,
`book.json` optional), print each validation warning as `Warning: <message>` without failing, and
write the EPUB, the reading site, or both. Without either output flag it SHALL fail with
`Error: Nothing to build: pass --epub <file> and/or --site <dir>`.

#### Scenario: Build a plain Markdown folder

- **GIVEN** the design-docs fixture, which has no `book.json` and one broken link
- **WHEN** `booksmith build spec/fixtures/design-docs --epub out.epub` runs
- **THEN** it exits 0, writes `out.epub`, and prints `Warning: 01-overview.md links to archive.md, which does not exist`

#### Scenario: Nothing to build

- **WHEN** `booksmith build spec/fixtures/design-docs` runs without `--epub` or `--site`
- **THEN** it exits 1 and prints `Error: Nothing to build: pass --epub <file> and/or --site <dir>`

#### Scenario: Site and EPUB together

- **WHEN** `booksmith build spec/fixtures/design-docs --site site --epub book.epub` runs
- **THEN** it exits 0, `site/01-overview/index.html` exists and `book.epub` is written

## ADDED Requirements

### Requirement: Serve a live preview

`booksmith serve [folder] [--port <n>] [--host <interface>] [--poll]` SHALL serve the book's
reading site, print `Serving <title> at <url>`, rebuild and notify open pages as files change, bind
to `127.0.0.1` unless another host is given (printing a warning for a non-loopback host), and exit
0 when interrupted.

#### Scenario: Preview until interrupted

- **WHEN** `booksmith serve spec/fixtures/design-docs --port 0 --poll` runs
- **THEN** it prints `Serving Payments Platform at http://127.0.0.1:<port>/`
- **AND** `/01-overview/` answers 200
- **AND** on SIGINT the process exits with code 0
