# Checkpoint

**Slice:** M1 — any folder is a book (`openspec/changes/m1-folder-as-book`)
**Branch:** `feature/restructure` (draft PR #4 → develop) · updated 2026-12-07 · 7/17 tasks

## Done

- M0 archived (`openspec/changes/archive/2026-12-07-m0-stabilize-pipeline`); first main specs
  `openspec/specs/{cli,epub-export}`. CI green on `790f1eb` (tests job; uploaders dropped).
- Dependencies: dev tools moved to devDependencies, adm-zip 0.6.1, vitest 4.1.12; `bun audit` clean.
- M1 group 1 (loader) and group 2 (nav) done: `loadFolder` with optional book.json, titles,
  per-folder reading order, `.booksmithignore`, stable content ids, `book.nav` with heading
  outlines, SUMMARY.md override. `loadBook` delegates to `loadFolder`.

## Remaining

- M1 3.x render pipeline (createRenderer, link rewriting, SVG, sanitiser, mermaid)
- M1 4.x wire-up (EPUB via renderer, validate links/assets, `build` command, docs/ in CI, lossless save)

## Next command

`openspec-apply-change m1-folder-as-book`, task 3.1 (failing spec for `createRenderer`).

## Open questions

- CI hardening: `actions/checkout@v3` and `actions/setup-node@v3` use mutable tags and the
  deprecated Node 20 runtime; Node 20 is EOL (vitest 5 would need Node 22.12+)

## Known broken

- `booksmith import` fails on real EPUBs (OPF root mismatch) — M6 task 1.0
- `clean` in place injects loader fields into front matter — M1 task 4.5
- Raw HTML in Markdown is not sanitized yet — M1 task 3.4
- Lint: 23 errors repo-wide, all in files not yet touched by M0/M1
