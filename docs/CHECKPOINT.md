# Checkpoint

**Slice:** M1 — any folder is a book (`openspec/changes/m1-folder-as-book`)
**Branch:** `feature/restructure` (draft PR #4 → develop) · updated 2026-12-07 · 0/17 tasks committed

## Done

- M0 archived (`openspec/changes/archive/2026-12-07-m0-stabilize-pipeline`); first main specs
  `openspec/specs/{cli,epub-export}`. CI green on `790f1eb` (tests job; uploaders dropped).
- Dependencies: dev tools moved to devDependencies, adm-zip 0.6.1, vitest 4.1.12; `bun audit` clean.
- M1 in progress (uncommitted): `spec/fixtures/design-docs/`, `src/core/loader.js` (`loadFolder`),
  `spec/core/loader.spec.js` 6/6 green — tasks 1.1 + 1.2.

## Remaining

- M1 1.2 wire-up: `loadBook` delegates to `loadFolder` (drop the book.json requirement and
  `scanBookFolder`), then commit 1.1 + 1.2
- M1 1.3–1.5, 2.x (nav), 3.x (render pipeline), 4.x (wire-up, lossless save)

## Next command

`bun run test:ci`, then point `src/core/io.js` `loadBook` at `loadFolder`.

## Open questions

- CI hardening: `actions/checkout@v3` and `actions/setup-node@v3` use mutable tags and the
  deprecated Node 20 runtime; Node 20 is EOL (vitest 5 would need Node 22.12+)

## Known broken

- `booksmith import` fails on real EPUBs (OPF root mismatch) — M6 task 1.0
- `clean` in place injects loader fields into front matter — M1 task 4.5
- Raw HTML in Markdown is not sanitized yet — M1 task 3.4
- Lint: 23 errors repo-wide, all in files not yet touched by M0/M1
