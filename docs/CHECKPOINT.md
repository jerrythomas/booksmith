# Checkpoint

**Slice:** M0 — stabilize the pipeline (`openspec/changes/m0-stabilize-pipeline`)
**Branch:** `feature/restructure` · updated 2026-12-07 · 12/20 tasks

## Done

- Group 1 (green baseline) 1.1–1.5: NCX parser (`0c709fa`), fixtures read-only (`f692739`)
- Group 2 (valid EPUB) 2.1–2.7: exporter fix (`319cee0`); epubcheck 5.4.0 gate in the suite and CI.
  Exported fixture: 0 errors, 0 warnings. Suite 215/215.

## Remaining

- Group 3: CLI exit codes, `runCLI` export, `export` passes source (3.1–3.3)
- Group 4: move `convertXmlToJson` out of `src/parser.js` (opf.js imports it), delete legacy
  modules + specs, drop duplicate `saveBook`/`loadBook` in `core/book.js` and lint-clean that file
- Group 5: drop `bun.lockb`, `packageManager`, README commands

## Next command

`OPENSPEC_TELEMETRY=0 openspec instructions apply --change m0-stabilize-pipeline --json`
then task 3.1 (failing spec: `runCLI` on a missing source sets exit code 1).

## Open questions

- CI workflow hardening (outside M0): existing actions use mutable tags and the DeepSource step
  pipes `curl | sh`. New epubcheck steps are SHA-pinned.

## Known broken

- `booksmith export` CLI still resolves the default source and exit codes wrongly until group 3
- Raw HTML in Markdown passes into the EPUB unsanitized (sanitizer arrives with M1)
- Lint: 38 errors repo-wide (baseline 62)
