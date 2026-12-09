# cli — delta

## ADDED Requirements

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
