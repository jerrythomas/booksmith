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

### Requirement: Build a folder into an EPUB

`booksmith build [folder] --epub <file>` SHALL load the folder (default `.`, `book.json` optional),
print each validation warning as `Warning: <message>` without failing, and write the EPUB. Without
an output flag it SHALL fail with `Error: Nothing to build: pass --epub <file>`.

#### Scenario: Build a plain Markdown folder

- **GIVEN** the design-docs fixture, which has no `book.json` and one broken link
- **WHEN** `booksmith build spec/fixtures/design-docs --epub out.epub` runs
- **THEN** it exits 0, writes `out.epub`, and prints `Warning: 01-overview.md links to archive.md, which does not exist`

#### Scenario: Nothing to build

- **WHEN** `booksmith build spec/fixtures/design-docs` runs without `--epub`
- **THEN** it exits 1 and prints `Error: Nothing to build: pass --epub <file>`

### Requirement: Validate reports broken references

`booksmith validate` SHALL report every link or image that points at a missing file, a missing
heading, or outside the book as a warning naming the file, the target and the reason.

#### Scenario: Broken link in a design-docs folder

- **WHEN** `booksmith validate --source spec/fixtures/design-docs` runs
- **THEN** it prints `- 01-overview.md links to archive.md, which does not exist` under Warnings and exits 0
