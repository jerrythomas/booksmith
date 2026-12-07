# Checkpoint

**Slice:** M4 AI chat editing complete and archived; M5 or M6 next
**Branch:** `feature/restructure` (draft PR #4 → develop) · updated 2026-12-07

## Done

- M0–M3 archived; main specs `cli`, `epub-export`, `book-loading`, `render-pipeline`,
  `reader-site`, `search`, `review-annotations`. Suite 494 unit, 34 Playwright.

## Remaining

- M4 done: change pipeline (drafts, preview, decisions, conflict-checked atomic save, history,
  `--git`, undo, `changes list|show|undo`); Muse agent (tools, loop, prompt/scope/resolves,
  budget, `booksmith ai`, chat/changeset API, unsafe SVG refused); chat panel and review dialog
  (lazy chunks). Muse: Messages at `https://api.meta.ai`, Bearer key from `MUSE_API_KEY` or
  `META_API_KEY` (env or `.env`), `MUSE_BASE_URL` from the environment only.
- Tests: 562 unit, 41 Playwright (fake Muse); `bun run smoke:muse` passed live.
- M4 archived (CI green on `84f58c8`); main specs add `ai-editing`, `change-pipeline` and the
  `ai`/`changes`/serve chat requirements in `cli`.
- Next: M6 EPUB import fidelity (`m6-epub-import-fidelity`, recommended) or M5 emaki.

## Next command

`openspec-apply-change m6-epub-import-fidelity` (re-read its design first; task 1.0 reproduces the import bug)

## Open questions

- CI: `actions/checkout@v3` / `setup-node@v3` are mutable tags on EOL Node 20
- Real Mermaid render needs `mmdc`'s headless Chrome; only the failure path is verified

## Known broken

- `booksmith import` fails on real EPUBs (OPF root mismatch) — M6 task 1.0
- Lint: errors remain repo-wide only in files M2/M3 did not touch (`formats/epub/import.js`,
  `formats/index.js`, `formats/epub/index.js`, two specs)
