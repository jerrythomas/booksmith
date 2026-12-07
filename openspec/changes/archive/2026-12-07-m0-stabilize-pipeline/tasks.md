# M0 tasks (each: red spec → green → commit)

## 1. Green baseline

- [x] 1.1 Fix `spec/ncx-parser.spec.js`: import `JSDOM` from the mocked module, or better,
      drop the mocks and parse the real `spec/fixtures/toc.ncx` / `sample-toc.ncx`
      (done: the mock spec and both NCX files were truncated; replaced by real-fixture tests in
      `spec/formats/epub/navigation.spec.js`, and `epub-navigation/nested-toc.ncx` repaired)
- [x] 1.2 Fix the syntax error in `spec/navigation.spec.js` (it cannot be parsed), or fold
      its cases into `spec/formats/epub/navigation.spec.js` and delete it
- [x] 1.3 Remove the duplicated JSDoc block above `parseXml` in `navigation.js`
- [x] 1.4 Restore `spec/fixtures/Test Book.epub` from git and find the test that rewrites it.
      Make it write to `fs.mkdtemp` (done: `epub.spec.js` and `converter.spec.js` now write to
      temp dirs; the EPUB was test output that nothing reads, so it was removed from git)
- [x] 1.5 Commit: `feat(epub): parse EPUB2 NCX navigation` (0c709fa)

## 2. Valid EPUB export

- [x] 2.1 Spec: exporting `spec/fixtures/minimal` yields `.xhtml` entries (no `.md`) whose
      body contains `<h1>` rendered from the Markdown
- [x] 2.2 Spec: manifest ids are unique and match `^[A-Za-z_][\w.-]*$` (no `undefined`)
- [x] 2.3 Spec: exactly one `dcterms:modified`, in `CCYY-MM-DDThh:mm:ssZ` format
- [x] 2.4 Spec: assets are read relative to `book.source` (set by `loadBook`), not cwd
- [x] 2.5 Spec: `exportBook(book, 'out/x.epub')` writes exactly that file
- [x] 2.6 Spec: an `.svg` asset gets media-type `image/svg+xml`
- [x] 2.7 Implement; add `epubcheck` (Java jar or `@likecoin/epubcheck-ts`) to the CI workflow
      on the exported fixture (done: official W3C epubcheck 5.4.0 jar, sha256-pinned, fetched by
      `scripts/epubcheck.js`; `spec/formats/epub/epubcheck.spec.js` asserts 0 errors; CI sets up
      Java 21 and caches the jar. Implementation in 319cee0)

## 3. CLI

- [x] 3.1 Spec: `runCLI(['node','booksmith','export','-s','missing'])` sets exit code 1 and
      prints `Error:` to stderr
- [x] 3.2 Export `runCLI` from `cli.js`; `index.js` and `bin` use it; `cli.spec.js` runs it
      in-process (done: `bin` now points at a new `src/bin.js`, because the old `index.js` self-run
      check never matched through the installed symlink; `exports` added so `import 'booksmith'`
      resolves; verified with a packed install)
- [x] 3.3 Spec + implement: `export` passes the source folder through (via `book.source` from
      `loadBook`, task 2.4; covered end to end in `spec/cli.e2e.spec.js`)

## 4. One codebase

- [x] 4.1 For each legacy module, check for callers with
      `rg --no-ignore -g '!node_modules' "from '\.\./src/(book|epub|export|converter|parser|init|types)"`
      and migrate the specs that still cover behaviour to `src/core` / `src/formats` (done by
      resolving every relative import, since the regex missed `../../parser.js`; only `opf.js`
      depended on the legacy tree)
- [x] 4.2 Delete the legacy modules and their specs; drop the duplicates in `core/book.js`
      (98027b1; `parser.js` and `types.js` moved rather than deleted, see commit)
- [x] 4.3 Make `init` go through `createBook` + `saveBook` (writes `book.json`); delete `starter`
      if unused

## 5. Housekeeping

- [x] 5.1 Delete `bun.lockb`; add `"packageManager": "pnpm@…"` (35282cf; `pnpm-lock.yaml` was
      stale and failed a frozen install, so it was regenerated in the same commit)
- [x] 5.2 README: real commands (`init/import/export/validate/clean/formats`) and an accurate
      status table (`spec/docs.spec.js` fails if the README documents a command the CLI lacks)

## Success measure (recorded 2026-12-07)

Checked against the proposal's success measure on `790f1eb`, CI run 47864544202 (green):

- `bun run test:ci`: 0 failures (19 files, 206 tests), locally and in CI
- the EPUB exported from `spec/fixtures/minimal` passes W3C epubcheck 5.4.0 with 0 errors and
  0 warnings (`spec/formats/epub/epubcheck.spec.js`, run in CI on Java 21)
- the CLI error path exits 1 (`spec/cli.e2e.spec.js`, including the installed bin)
