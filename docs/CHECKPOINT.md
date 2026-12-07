# Checkpoint

**Slice:** M4 AI chat editing (Muse) — 7/19 tasks: change pipeline done; agent next
**Branch:** `feature/restructure` (draft PR #4 → develop) · updated 2026-12-07

## Done

- M0–M3 archived; main specs `cli`, `epub-export`, `book-loading`, `render-pipeline`,
  `reader-site`, `search`, `review-annotations`.
- M3: JSONL store with ULIDs; anchoring (section text shared by Node and browser; exact →
  page → fuzzy in own section with both neighbours); orphans listed never removed; SVG targets;
  serve API (loopback Host + Origin + JSON, 64 KB, 500 not crash); `review export|list`;
  `serve --author`; viewer: select → Annotate, CSS Custom Highlight API, side panel (filters,
  threads, resolve, jump), diagram picking in the lightbox; review tools as a lazy chunk.
- Viewer entry is content-hashed (`viewer-<hash>.js`); 140 KB budget test on it.
- Tests: 438 unit, 34 Playwright (one worker; serves a temp copy of the fixture).
- Success measure: 40/40 re-anchored, 40/40 orphaned when deleted, JSON packet byte-identical.

## Remaining

- M4 provider decided: Muse via Meta's Model API, Anthropic Messages format at
  `https://api.meta.ai`, Bearer `MUSE_API_KEY` (user keeps it in the ignored `.env`), model
  `muse-spark-1.3`; chat disabled without the key. WebLLM deferred.
- M4 done: 1.1–1.7 (`resolveInRoot`, changesets, preview over a temp copy, decisions,
  conflict-checked atomic save + history + annotation resolve, `--git` commit, undo,
  `changes list|show|undo`). Monotonic ULIDs.
- M4 next: 2.1 tools, 2.2 agent loop (mocked Messages client), 2.3 prompt/scope, 2.4 budget +
  key handling (read only MUSE_API_KEY/BOOKSMITH_MODEL from `.env`), 2.5 `booksmith ai`,
  2.6 endpoints + notice + SVG sanitise, 2.7 live smoke test; 3.1–3.3 UI.

## Next command

`openspec-apply-change m4-ai-chat-editing` (task 2.1), tests first in `spec/ai/`.

## Open questions

- CI: `actions/checkout@v3` / `setup-node@v3` are mutable tags on EOL Node 20
- Real Mermaid render needs `mmdc`'s headless Chrome; only the failure path is verified

## Known broken

- `booksmith import` fails on real EPUBs (OPF root mismatch) — M6 task 1.0
- Lint: errors remain repo-wide only in files M2/M3 did not touch (`formats/epub/import.js`,
  `formats/index.js`, `formats/epub/index.js`, two specs)
