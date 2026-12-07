# Checkpoint

**Slice:** M1 — any folder is a book (`openspec/changes/m1-folder-as-book`)
**Branch:** `feature/restructure` (draft PR #4 → develop) · updated 2026-12-07 · 17/17 tasks

## Done

- M0 archived (`openspec/changes/archive/2026-12-07-m0-stabilize-pipeline`); main specs
  `openspec/specs/{cli,epub-export}`.
- Dependencies: dev tools in devDependencies, adm-zip 0.6.1, vitest 4.1.12; `bun audit` clean.
- M1 complete: `loadFolder` (book.json optional, titles, folder reading order, `.booksmithignore`,
  stable ids, `book.nav`, SUMMARY.md); shared renderer `src/render/` (GFM, heading ids, link
  rewriting, images, inline SVG, sanitiser, optional Mermaid); EPUB export through it;
  `validate` reports broken links; `booksmith build <dir> --epub <file>`; lossless save.
  Success measure recorded in the change's tasks.md. Suite 290/290.

## Remaining

- Confirm CI is green on the final M1 commit, then archive M1 (syncs `book-loading`,
  `render-pipeline` into `openspec/specs/`)
- Next milestone: M2 reader site (needs the viewer stack decision, roadmap §5.1)

## Next command

`gh run list --branch feature/restructure --limit 1`, then `openspec-archive-change m1-folder-as-book`.

## Open questions

- Viewer stack for M2: Svelte 5 + Rokkit (recommended) or plain HTML + vanilla JS
- CI hardening: `actions/checkout@v3` and `actions/setup-node@v3` use mutable tags and the
  deprecated Node 20 runtime (Node 20 is EOL; vitest 5 would need Node 22.12+)
- A successful real Mermaid render needs `mmdc`'s headless Chrome
  (`npx puppeteer browsers install chrome-headless-shell`); only the stubbed CLI contract and the
  real failure path are verified

## Known broken

- `booksmith import` fails on real EPUBs (OPF root mismatch) — M6 task 1.0
- Lint: 18 errors repo-wide, all in files M1 did not touch (`formats/epub/import.js`,
  `formats/index.js`, `formats/epub/index.js`, two specs)
