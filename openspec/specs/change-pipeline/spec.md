# change-pipeline Specification

## Purpose

How proposed edits reach a book: drafted in memory as a changeset (unique-match replacements and whole files), previewed as rendered pages, reviewed edit by edit, then saved atomically with conflict checks, history and resolved annotations, optionally committed with git, and undone byte for byte; confined to the book and never writing unsafe SVG.

## Requirements

### Requirement: Edits are drafted, never written directly

Every edit to book sources made through Booksmith's AI or API SHALL first be recorded in
a draft changeset. No source file SHALL change until the changeset is saved.

#### Scenario: Draft leaves disk untouched

- **GIVEN** a changeset with an edit to `01-overview.md`
- **WHEN** it is previewed
- **THEN** the preview shows the edited content
- **AND** `01-overview.md` on disk is byte-identical to before

### Requirement: Unique-match replace

A `replace` edit SHALL apply only if `old` occurs exactly once in the current virtual
file. Otherwise it SHALL be rejected with a reason (`not-found` | `ambiguous`).

#### Scenario: Ambiguous match

- **GIVEN** `01-overview.md` contains the word `TODO` twice
- **WHEN** an edit replaces `TODO` with `Done`
- **THEN** the edit is rejected with `ambiguous` and the changeset is unchanged

### Requirement: Per-edit review

Each edit SHALL be individually acceptable or rejectable. Saving SHALL apply only the
accepted edits.

#### Scenario: Partial acceptance

- **GIVEN** a changeset with edits E1 and E2
- **WHEN** E1 is accepted, E2 is rejected, and the changeset is saved
- **THEN** only E1's change is on disk

### Requirement: Atomic, reversible save

Saving SHALL write the accepted edits atomically, back up the originals under
`.booksmith/history/<id>/`, resolve the linked annotations, and trigger a rebuild.
`booksmith changes undo <id>` SHALL restore the originals byte-for-byte.

#### Scenario: Conflict on save

- **GIVEN** a draft based on `01-overview.md` at hash H1
- **AND** the file was edited in an editor (now H2)
- **WHEN** Save is pressed
- **THEN** nothing is written and the UI reports a conflict for `01-overview.md`

#### Scenario: Git commit

- **GIVEN** `serve --git` and a saved changeset touching 2 files
- **THEN** one commit exists containing exactly those 2 files, with message `docs: <summary>`

### Requirement: Writes confined to the book root

Paths SHALL be resolved inside the book root after symlink resolution, including for files
that do not exist yet. Absolute paths, `..` escapes and symlinks leading out SHALL be rejected.
Writes SHALL be limited to pages, SVG diagrams, images and `book.json`, never inside hidden
folders such as `.booksmith/` or `.git/`.

#### Scenario: Escape attempt

- **WHEN** an edit targets `../package.json`
- **THEN** it is rejected with "../package.json is outside the book folder" and the changeset is unchanged

#### Scenario: Write to booksmith data

- **WHEN** a new file targets `.booksmith/annotations/x.md`
- **THEN** it is rejected with ".booksmith/annotations/x.md cannot be written"

### Requirement: Unsafe SVG is never written

An SVG SHALL NOT be drafted or saved when it would contain a script, an event-handler
attribute, a `javascript:` or `data:text/html` link, or an embedded document
(`foreignObject`, `iframe`, `object`, `embed`). Such proposals SHALL be refused with what to
remove, and saving SHALL check again. Safe diagrams SHALL be saved exactly as edited.

#### Scenario: Script in a proposed diagram

- **WHEN** an edit would add `<script>` to `flow.svg`
- **THEN** it is refused with "flow.svg would contain a <script> element; …" and the changeset is unchanged

#### Scenario: Safe diagram edit

- **GIVEN** a diagram whose label is edited from "Gateway" to "API Gateway"
- **WHEN** the changeset is saved
- **THEN** the file differs from the original only by that edit
