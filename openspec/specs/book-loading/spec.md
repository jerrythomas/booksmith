# book-loading Specification

## Purpose

Turning a folder of Markdown files (book.json optional) into a Book: metadata, ordered contents with stable ids and titles, assets, a navigation tree, and lossless saving back to disk.

## Requirements

### Requirement: Folder without book.json loads

The loader SHALL accept any readable folder containing at least one `.md` file. It SHALL
NOT require `book.json`. If `book.json` exists, its metadata SHALL override the derived
defaults.

#### Scenario: Plain design-docs folder

- **GIVEN** `spec/fixtures/design-docs/` with no `book.json` and a `README.md` starting `# Payments Platform`
- **WHEN** `loadFolder` runs on it
- **THEN** `book.metadata.title` is `Payments Platform`
- **AND** every `.md` file appears in `book.contents`, and `diagram.svg` appears in `book.assets`

#### Scenario: Empty folder

- **GIVEN** a folder with no `.md` files
- **WHEN** `loadFolder` runs
- **THEN** it throws `No markdown files found in <path>`

### Requirement: Title resolution

Each content item's title SHALL be the front-matter `title`, else its first H1, else
the humanised filename without the numeric prefix.

#### Scenario: Title from heading

- **GIVEN** `01-overview.md` without front matter, whose first line is `# System Overview`
- **THEN** its title is `System Overview`

### Requirement: Navigation tree

`book.nav` SHALL mirror the folder hierarchy (a folder's `README.md`/`index.md` is its
landing page) and include each page's heading outline. If `SUMMARY.md` is present, it
SHALL define the order and nesting.

#### Scenario: Nested folder becomes a section

- **GIVEN** `02-architecture/README.md` and `02-architecture/01-data-flow.md`
- **THEN** `book.nav` has a node `Architecture` whose `path` is `02-architecture/README.md`
  and which has one child `Data Flow`

### Requirement: Stable content ids

Each content item SHALL have `id` = its relative path without extension, using `/`
separators. The id SHALL be identical across repeated loads.

#### Scenario: Id is the path

- **WHEN** `02-architecture/01-data-flow.md` is loaded twice
- **THEN** `02-architecture/01-data-flow.md` has id `02-architecture/01-data-flow` both times

### Requirement: Ignores

The loader SHALL skip `node_modules`, `.git`, `dist`, `.booksmith`, dotfiles, and any
pattern in `.booksmithignore` (gitignore syntax).

#### Scenario: Ignored paths are not loaded

- **GIVEN** a folder containing `node_modules/x.md`, `.git/y.md`, `drafts/z.md` and a `.booksmithignore` listing `drafts/`
- **WHEN** `loadFolder` runs
- **THEN** none of `x.md`, `y.md` or `z.md` appear in `book.contents`

### Requirement: Saving an unchanged book is lossless

Saving a loaded book SHALL NOT add loader-internal fields (`order`, `type`, derived `title`,
`source`) to Markdown front matter or default-valued fields to `book.json`. Loading and saving a
book without changes SHALL leave every source file byte-identical.

#### Scenario: Clean in place without changes

- **GIVEN** the `book_with_cover` fixture copied to a temp folder
- **WHEN** `booksmith clean --source <copy>` runs and there is nothing to clean
- **THEN** every file in the copy is byte-identical to the fixture

### Requirement: Saving keeps the rest of book.json

Saving a book whose metadata changed SHALL rewrite only `metadata` (and `id`) in `book.json` and
keep every other key that was read, such as `config`.

#### Scenario: Metadata edit keeps config

- **GIVEN** a book whose `book.json` has `config.styles`
- **WHEN** its title is changed and the book is saved in place
- **THEN** `book.json` has the new title and the same `config.styles`
