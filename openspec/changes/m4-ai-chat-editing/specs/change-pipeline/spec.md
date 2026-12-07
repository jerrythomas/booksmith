# change-pipeline — delta

## ADDED Requirements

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

Paths SHALL be resolved inside the book root after symlink resolution. Absolute paths,
`..` escapes, and `.booksmith/` targets SHALL be rejected.

#### Scenario: Escape attempt

- **WHEN** an edit targets `../package.json`
- **THEN** it is rejected with `path-outside-root` and the changeset is unchanged
