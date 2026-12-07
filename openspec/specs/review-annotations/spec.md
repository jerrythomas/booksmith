# review-annotations Specification

## Purpose

Review annotations on a book in the live preview: comments, suggestions, questions and notes anchored to text or diagram elements, stored as append-only JSONL beside the book, re-anchored after edits (orphaned, never dropped, when their text is gone), threaded with status changes, written only from the preview's own pages, and consolidated into a review packet for people or AI.

## Requirements

### Requirement: Create an anchored annotation

In `serve` mode, a reader SHALL be able to select text or an SVG element and save an
annotation (kind, body, optional replacement). It SHALL be persisted to
`.booksmith/annotations/<contentId>.jsonl`.

#### Scenario: Comment on a sentence

- **GIVEN** the Data Flow page is open
- **WHEN** the reader selects "retries are unbounded" and saves the comment "Cap at 5"
- **THEN** `.booksmith/annotations/02-architecture/01-data-flow.jsonl` gains one record with
  `target.quote.exact = "retries are unbounded"` and `target.heading = "queues"`
- **AND** the text is highlighted on the page

### Requirement: Annotation writes are local and same-origin

The annotation API SHALL exist only under `serve`, and SHALL accept writes only from the
preview's own pages: a request whose `Origin` differs from the preview's origin SHALL be
refused with 403, one without `Content-Type: application/json` with 415, and a body over
64 KB with 413. Pages from `build --site` SHALL NOT show annotation controls.

#### Scenario: Another site tries to write

- **GIVEN** `serve` is running on `http://127.0.0.1:4321`
- **WHEN** a request to `POST /_booksmith/api/annotations` arrives with `Origin: https://evil.example`
- **THEN** it is refused with 403 and no record is written

#### Scenario: Static site

- **WHEN** a page built with `build --site` is opened
- **THEN** it has no annotation controls and makes no annotation API requests

### Requirement: Annotations survive edits

When the source changes, annotations SHALL be re-anchored. If the quoted text cannot
be found, the annotation SHALL be marked `orphaned` and still be listed. It SHALL NOT
be deleted.

#### Scenario: Unrelated edit above the anchor

- **GIVEN** an annotation on "retries are unbounded"
- **WHEN** a paragraph is inserted earlier in the file
- **THEN** the annotation still highlights the same words

#### Scenario: Quoted text removed

- **WHEN** the sentence containing the quote is deleted
- **THEN** the annotation shows as `orphaned` in the panel, with its original quote

### Requirement: Threads and status

Annotations SHALL support replies (same `thread`) and status transitions
`open → resolved | wontfix → open`. History is kept by appending records.

#### Scenario: Reply and resolve

- **GIVEN** open annotation A
- **WHEN** a reviewer replies and then marks A `resolved`
- **THEN** the panel shows A as resolved with its reply in the thread
- **AND** the JSONL file holds the original record plus two appended records (reply, status op)

### Requirement: Consolidated review packet

`booksmith review export <folder>` SHALL produce one document grouping open annotations
by page and section. Each entry SHALL include its stable id, kind, author, quoted
context, body, and any suggested replacement. Both Markdown and JSON forms SHALL be
available.

#### Scenario: Export for an AI or reviewer

- **GIVEN** 3 open and 2 resolved annotations across 2 pages
- **WHEN** `review export --status open --format md` runs
- **THEN** the output has 2 page sections containing 3 entries in total, each with a quote block and id
