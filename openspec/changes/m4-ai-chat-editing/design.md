# M4 design

## Modules

```
src/ai/client.js       thin wrapper over @anthropic-ai/sdk; streaming; model/config; cost guard
src/ai/tools.js        tool schemas + handlers (read-only + propose_*), all paths via resolveInRoot()
src/ai/agent.js        runTurn(conversation, scope, changeset) -> stream of events (text | tool | changeset-updated)
src/ai/prompt.js       system prompt: role, book conventions (front matter, numbering, SVG style), "edit via propose_* only"
src/changes/changeset.js  create/add/revise/serialize; apply-in-memory -> virtual file map
src/changes/apply.js      atomic write, history backup, git commit (simple-git or child_process), undo
src/serve/api/chat.js     POST /_booksmith/api/chat (SSE stream), GET/POST /_booksmith/api/changesets/:id/{accept,reject,save}
```

## Changeset

```json
{
  "id": "cs_01JF…",
  "status": "draft|saved|discarded",
  "summary": "Cap retries; add DLQ to diagram",
  "resolves": ["01JF…"],
  "edits": [
    {
      "path": "02-architecture/01-data-flow.md",
      "op": "replace",
      "old": "…",
      "new": "…",
      "accepted": null
    },
    { "path": "02-architecture/diagram.svg", "op": "write", "content": "<svg…>", "accepted": null }
  ]
}
```

- `propose_edit` checks that `old` occurs exactly once in the _virtual_ file (sources plus
  earlier edits in the draft). Otherwise it returns an error to the model, which retries.
  This is the same contract as Claude Code's Edit tool, which models handle reliably.
- The preview render uses the M1 renderer over the virtual file map. Nothing touches disk.
- Drafts are persisted to `.booksmith/changesets/<id>.json`, so a browser refresh keeps them.

## Path safety

`resolveInRoot(root, p)`: reject absolute paths, normalise, check
`realpath(result).startsWith(realpath(root) + sep)`. Writes are allowed only for `.md`,
`.svg`, `.json` (book.json) and images. `.booksmith/` is never writable by tools.

## Save

1. Re-read each target file and verify its hash still matches the hash the draft was
   based on. If it changed, the save is a conflict: show it and ask the model to rebase.
2. Copy the originals to history, write each file via temp + rename, append resolve
   ops to the annotations.
3. With `--git`: stage exactly the touched paths and commit. Never push.

## Cost and limits

Per-turn token cap and per-session budget (config), shown in the panel. Prompt caching
for the book-structure system block. No content leaves the machine unless AI features
are used; the first use shows a one-time notice.
