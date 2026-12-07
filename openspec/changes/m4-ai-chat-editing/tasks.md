# M4 tasks

## 1. Change pipeline (no AI needed: build and test this first)

- [x] 1.1 Spec + impl `resolveInRoot` with traversal/absolute/symlink cases
- [x] 1.2 Spec + impl changeset model, virtual file map, unique-match `replace`
- [x] 1.3 Spec + impl preview render over the virtual map
- [x] 1.4 Spec + impl accept/reject per edit; save = atomic write + history + annotation resolve
- [x] 1.5 Spec + impl conflict detection (hash changed since draft)
- [x] 1.6 Spec + impl `--git` commit of exactly the touched paths; `changes undo` byte-identical restore
- [x] 1.7 CLI `changes list|show|undo`

## 2. AI agent

- [x] 2.1 Spec + impl tool handlers (read + propose\_\*) against fixtures
- [x] 2.2 Spec + impl agent loop with a mocked Messages client (no network in CI); Muse client:
      baseURL https://api.meta.ai, Bearer MUSE_API_KEY, model muse-spark-1.3 / --model
- [x] 2.3 System prompt + scope (page / selection / book / review packet)
- [x] 2.4 Token budget guard; no MUSE_API_KEY → chat disabled (503, CLI message), key never
      sent to the browser
- [x] 2.5 Headless `booksmith ai` writing a changeset file; `--yes` applies
- [x] 2.6 Chat/changeset/save endpoints behind M3's same-origin write guard; one-time
      data-egress notice per book; AI-written SVGs sanitised before save
- [x] 2.7 Live smoke test against real Muse, run only when MUSE_API_KEY is set

## 3. UI

- [x] 3.1 Chat panel (lazy chunk) with streaming, scope chips, attach review packet; disabled
      with the MUSE_API_KEY hint when no key
- [x] 3.2 Diff review: rendered and source views, accept/reject per edit, Save button
- [x] 3.3 Playwright e2e with a mocked AI: comment → changeset → save → reload shows the change

## Success measure (recorded 2026-12-07)

- Path escapes: `../`, absolute and Windows paths, NUL bytes, and symlinked files or folders
  leading out of the book are rejected for reads and writes, also for files that do not exist
  yet; writes are refused in hidden folders and for anything but pages, diagrams, images and
  book.json (`spec/utils/paths.spec.js`, `spec/ai/tools.spec.js`)
- SVG: scripts, event handlers, `javascript:`/`data:text/html` links and embedded documents are
  refused when proposed and again when saved, so none can be written (`spec/changes/svg.spec.js`)
- Nothing is written before Save: drafting, previews, tool calls and chat turns leave every file
  untouched (`spec/changes/changeset.spec.js`, `preview.spec.js`, `spec/serve/chat.spec.js`,
  `e2e/chat.e2e.js`)
- End to end with a fake Muse: a review comment is attached, Muse proposes the change, it is
  saved, the file changes, the comment is resolved and the page reloads with the text
  (`e2e/chat.e2e.js`)
- Undo: every saved changeset restores the originals byte for byte and removes created files
  (`spec/changes/undo.spec.js`)
- Real Muse: `bun run smoke:muse` passed against muse-spark-1.3 (read_page, then a correct
  propose_edit; nothing written)
