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
