# Checkpoint

**Slice:** M0 — stabilize the pipeline (`openspec/changes/m0-stabilize-pipeline`)
**Branch:** `feature/restructure` · updated 2026-12-07

## Done

- Group 1 (green baseline): 1.1–1.5. Suite is 203/203 green; NCX parser committed (`0c709fa`);
  tests no longer write into `spec/fixtures`.

## Remaining

- Group 2: valid EPUB export (2.1–2.7): md→xhtml, asset source path, exact output path,
  manifest ids, single `dcterms:modified`, svg media type, epubcheck in CI
- Group 3: CLI exit codes, `runCLI`, `export` passes source (3.1–3.3)
- Group 4: delete legacy modules + specs, single `saveBook`/`loadBook`, `init` via `book.json`
- Group 5: drop `bun.lockb`, `packageManager`, README commands

## Next command

`OPENSPEC_TELEMETRY=0 openspec instructions apply --change m0-stabilize-pipeline --json`
then task 2.1 (failing spec: exported fixture contains `.xhtml`, no `.md`).

## Open questions

- epubcheck runner for CI: Java jar vs an npm wrapper (decide in 2.7)

## Known broken

- `booksmith export` still broken end-to-end (cwd asset path, raw `.md` in EPUB) until group 2/3
- Lint: 41 errors repo-wide (baseline was 62); none in files touched by M0 so far
