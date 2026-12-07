# cli Specification

## Purpose

The `booksmith` command line: how commands are run, in-process or as the installed bin, and how success and failure are reported through exit codes and stderr.

## Requirements

### Requirement: Failures exit non-zero

Every command SHALL print `Error: <message>` to stderr and set exit code 1 on failure,
and SHALL exit 0 on success.

#### Scenario: Missing source

- **WHEN** `booksmith export -s ./does-not-exist -o x.epub` runs
- **THEN** stderr contains `Error:` and the process exits with code 1
- **AND** no `x.epub` file or directory is created

### Requirement: Programmatic entry point

`src/cli.js` SHALL export `runCLI(argv)`. The package `bin` and `src/index.js` SHALL use it.

#### Scenario: Run in-process

- **WHEN** a test calls `runCLI(['node', 'booksmith', 'formats'])`
- **THEN** it prints the import and export format lists without spawning a process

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

### Requirement: Validate reports broken references

`booksmith validate` SHALL report every link or image that points at a missing file, a missing
heading, or outside the book as a warning naming the file, the target and the reason.

#### Scenario: Broken link in a design-docs folder

- **WHEN** `booksmith validate --source spec/fixtures/design-docs` runs
- **THEN** it prints `- 01-overview.md links to archive.md, which does not exist` under Warnings and exits 0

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

### Requirement: AI editing from the command line

`booksmith ai "<instruction>" [--folder <dir>] [--review-packet <file>] [--yes] [--git]
[--model <id>]` SHALL run one Muse turn over the book and leave a draft changeset for review,
printing the model's words, the tools it used and how to review the draft. With `--yes` it
SHALL save the changeset (with `--git`, also commit the written files). Without
`MUSE_API_KEY` (or `META_API_KEY`) it SHALL fail before making any request.

#### Scenario: Draft from an instruction

- **GIVEN** `MUSE_API_KEY` is set
- **WHEN** `booksmith ai "Cap the retries" --folder docs` runs and Muse proposes one edit
- **THEN** it prints `Drafted <id> (1 edit). Review it with: booksmith changes show <id>` and no file changes

#### Scenario: No key

- **GIVEN** no `MUSE_API_KEY` or `META_API_KEY` in the environment or `.env`
- **WHEN** `booksmith ai "x"` runs
- **THEN** it exits 1 with `Error: Set MUSE_API_KEY before running booksmith ai (in the environment or a .env file)`

### Requirement: Changeset commands

`booksmith changes list [dir]` SHALL list changesets oldest first with status, edit count and
summary; `booksmith changes show <id> [dir]` SHALL show each edit with its decision and what it
changes; `booksmith changes undo <id> [dir]` SHALL undo a saved changeset, restoring the
original files byte for byte.

#### Scenario: Undo a saved changeset

- **GIVEN** a saved changeset that edited `02-architecture/01-data-flow.md`
- **WHEN** `booksmith changes undo <id>` runs
- **THEN** it prints `Undid <id>: restored 02-architecture/01-data-flow.md` and the file is as before

### Requirement: Preview chat settings

`booksmith serve` SHALL take `--model <id>` and print whether chat is on: `Chat: Muse (<model>)`
when a key is configured, otherwise `Chat is off: Set MUSE_API_KEY before running booksmith serve`.

#### Scenario: Serve without a key

- **GIVEN** no Muse key is configured
- **WHEN** `booksmith serve docs` starts
- **THEN** it prints `Chat is off: Set MUSE_API_KEY before running booksmith serve` and the preview works as before
