# M0 — Stabilize the pipeline

## Why

The restructure (`e82905e`) left the headline feature broken. `booksmith export`
either crashes (assets resolved against cwd) or, through the API, writes an EPUB
that holds raw Markdown declared as XHTML. Two failing spec files block a green
suite, and the legacy `src/*.js` tree is still maintained in parallel with
`src/core` + `src/formats`. Everything later in the roadmap builds on this path.

## What changes

- Fix the two red spec files and commit the uncommitted NCX parser (removing the
  duplicated JSDoc block it introduced).
- EPUB export converts Markdown to XHTML (reinstating what legacy `converter.js` did),
  resolves assets against the book's source folder, writes to the exact `--output` file
  path, gives every manifest item a unique valid id, and emits `dcterms:modified` once.
- CLI exits non-zero on error. `cli.js` exports `runCLI(argv)`, and `index.js` and
  the `bin` use it.
- `contentTypes` gains `svg`, `gif` and `webp`. SVG assets are added to the manifest
  with `image/svg+xml`.
- Delete the legacy modules (`src/book.js`, `epub.js`, `export.js`, `converter.js`,
  `parser.js`, `init.js`, `types.js`) after moving any still-needed helpers into
  `src/core` / `src/utils`. Their specs are migrated or deleted alongside.
  Remove the `saveBook`/`loadBook` duplicates from `core/book.js`.
- Tests stop mutating fixtures (restore `spec/fixtures/Test Book.epub`).
- Pick pnpm and delete `bun.lockb`. Correct the README command list.

## Impact

- Capabilities: `epub-export` (ADDED — first baseline), `cli` (ADDED — first baseline)
- Breaking: `export` writes a file at `--output` instead of `<output>/<title>.epub`.
  Legacy deep imports (`booksmith/src/book.js`, …) are removed. The package is still
  at `1.0.0-next.*`, so this is acceptable.

## Success measure

`pnpm run test:ci` shows 0 failures; the EPUB exported from `spec/fixtures/minimal`
passes `epubcheck` with 0 errors (checked in CI); the CLI error path exits 1.
