# Checkpoint

**Slice:** M0 — stabilize the pipeline (`openspec/changes/m0-stabilize-pipeline`)
**Branch:** `feature/restructure` · updated 2026-12-07 · 20/20 tasks — ready for review/archive

## Done

- Group 1 (green baseline): NCX parser (`0c709fa`), fixtures read-only (`f692739`)
- Group 2 (valid EPUB): exporter fix (`319cee0`), epubcheck 5.4.0 gate in suite + CI (`8b0593d`)
- Group 3 (CLI): `runCLI`, `src/bin.js`, exit codes, `exports` field (`8fc88b1`)
- Group 4 (one codebase): legacy tree removed (`98027b1`), cover warning via `validateBook` (`10dcffe`)
- Group 5: single package manager + lockfile, README + drift spec. Switched pnpm → bun afterwards
  at the user's request (`bun.lock`, `packageManager: bun@1.4.4`, CI on `oven-sh/setup-bun`)
- Suite 206/206, coverage 93%, exported fixture passes epubcheck with 0 errors / 0 warnings

## Remaining

- None in M0. Success measures to confirm before `openspec archive m0-stabilize-pipeline`:
  CI green on push (needs the branch pushed — not done), epubcheck step runs in CI

## Next command

`git push -u origin feature/restructure` (after review), watch CI, then
`OPENSPEC_TELEMETRY=0 openspec archive m0-stabilize-pipeline`; next slice M1 (`openspec-apply-change m1-folder-as-book`).

## Open questions

- CI hardening: `actions/checkout@v3` and `actions/setup-node@v3` still use mutable tags and the
  deprecated Node 20 action runtime. Coverage uploaders (CodeClimate, DeepSource) were dropped at the
  user's choice; coverage is a CI artifact

## Known broken

- `clean` in place injects loader fields into Markdown front matter (M1 task 4.5)
- Raw HTML in Markdown passes into the EPUB unsanitized (M1 sanitizer)
- Lint: 23 errors repo-wide (baseline 62), all in files M0 did not touch
