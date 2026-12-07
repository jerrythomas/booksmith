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
