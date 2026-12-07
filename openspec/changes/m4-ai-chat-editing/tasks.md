# M4 tasks

## 1. Change pipeline (no AI needed: build and test this first)

- [ ] 1.1 Spec + impl `resolveInRoot` with traversal/absolute/symlink cases
- [ ] 1.2 Spec + impl changeset model, virtual file map, unique-match `replace`
- [ ] 1.3 Spec + impl preview render over the virtual map
- [ ] 1.4 Spec + impl accept/reject per edit; save = atomic write + history + annotation resolve
- [ ] 1.5 Spec + impl conflict detection (hash changed since draft)
- [ ] 1.6 Spec + impl `--git` commit of exactly the touched paths; `changes undo` byte-identical restore
- [ ] 1.7 CLI `changes list|show|undo`

## 2. AI agent

- [ ] 2.1 Spec + impl tool handlers (read + propose\_\*) against fixtures
- [ ] 2.2 Spec + impl agent loop with a recorded/mocked Anthropic client (no network in CI)
- [ ] 2.3 System prompt + scope (page / selection / book / review packet)
- [ ] 2.4 Token budget guard + missing-API-key error message
- [ ] 2.5 Headless `booksmith ai` writing a changeset file; `--yes` applies

## 3. UI

- [ ] 3.1 Chat panel with streaming, scope chips, attach review packet
- [ ] 3.2 Diff review: rendered and source views, accept/reject per edit, Save button
- [ ] 3.3 Playwright e2e with a mocked AI: comment → changeset → save → reload shows the change
