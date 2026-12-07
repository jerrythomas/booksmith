# Checkpoint

**Slice:** M4 AI chat editing (Muse) — 16/19 tasks: pipeline and agent done; UI next
**Branch:** `feature/restructure` (draft PR #4 → develop) · updated 2026-12-07

## Done

- M0–M3 archived; main specs `cli`, `epub-export`, `book-loading`, `render-pipeline`,
  `reader-site`, `search`, `review-annotations`. Suite 494 unit, 34 Playwright.

## Remaining

- Muse via Meta's Model API (Messages at `https://api.meta.ai`, Bearer key, `muse-spark-1.3`).
  Key: `MUSE_API_KEY` or `META_API_KEY` (env, else only those names from `.env`, which is
  ignored by git). Live check: `bun run smoke:muse` passed.
- Done: 1.1–1.7 change pipeline; 2.1–2.7 tools, agent loop, prompt/scope/resolves, config and
  budget, `booksmith ai`, chat/changeset API (`src/serve/chat.js`, 503 without key, data
  notice, shared guard), unsafe SVG refused (not rewritten), live smoke test.
- Next: 3.1 chat panel (lazy chunk, streaming, scope chips, review toggle, disabled hint),
  3.2 diff review (rendered + source, accept/reject, Save), 3.3 Playwright with a mocked Muse
  (needs a MUSE base-URL override so the spawned preview can use a fake Messages server).

## Next command

`openspec-apply-change m4-ai-chat-editing` (task 3.1), browser tests first.

## Open questions

- CI: `actions/checkout@v3` / `setup-node@v3` are mutable tags on EOL Node 20
- Real Mermaid render needs `mmdc`'s headless Chrome; only the failure path is verified

## Known broken

- `booksmith import` fails on real EPUBs (OPF root mismatch) — M6 task 1.0
- Lint: errors remain repo-wide only in files M2/M3 did not touch (`formats/epub/import.js`,
  `formats/index.js`, `formats/epub/index.js`, two specs)
