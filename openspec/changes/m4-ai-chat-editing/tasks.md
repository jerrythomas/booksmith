# M4 tasks

## 1. Change pipeline (no AI needed: build and test this first)

- [x] 1.1 Spec + impl `resolveInRoot` with traversal/absolute/symlink cases
- [x] 1.2 Spec + impl changeset model, virtual file map, unique-match `replace`
- [ ] 1.3 Spec + impl preview render over the virtual map
- [ ] 1.4 Spec + impl accept/reject per edit; save = atomic write + history + annotation resolve
- [ ] 1.5 Spec + impl conflict detection (hash changed since draft)
- [ ] 1.6 Spec + impl `--git` commit of exactly the touched paths; `changes undo` byte-identical restore
- [ ] 1.7 CLI `changes list|show|undo`

## 2. AI agent

- [ ] 2.1 Spec + impl tool handlers (read + propose\_\*) against fixtures
- [ ] 2.2 Spec + impl agent loop with a mocked Messages client (no network in CI); Muse client:
      baseURL https://api.meta.ai, Bearer MUSE_API_KEY, model muse-spark-1.3 / --model
- [ ] 2.3 System prompt + scope (page / selection / book / review packet)
- [ ] 2.4 Token budget guard; no MUSE_API_KEY → chat disabled (503, CLI message), key never
      sent to the browser
- [ ] 2.5 Headless `booksmith ai` writing a changeset file; `--yes` applies
- [ ] 2.6 Chat/changeset/save endpoints behind M3's same-origin write guard; one-time
      data-egress notice per book; AI-written SVGs sanitised before save
- [ ] 2.7 Live smoke test against real Muse, run only when MUSE_API_KEY is set

## 3. UI

- [ ] 3.1 Chat panel (lazy chunk) with streaming, scope chips, attach review packet; disabled
      with the MUSE_API_KEY hint when no key
- [ ] 3.2 Diff review: rendered and source views, accept/reject per edit, Save button
- [ ] 3.3 Playwright e2e with a mocked AI: comment → changeset → save → reload shows the change
