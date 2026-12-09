# M4 design

## Modules

```
src/ai/client.js       Messages client for Muse: @anthropic-ai/sdk with baseURL https://api.meta.ai,
                       authToken = MUSE_API_KEY (Bearer), model muse-spark-1.3; streaming; budget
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

## Provider: Muse (Meta Model API)

Meta's Model API serves the Anthropic Messages format at `https://api.meta.ai` (`/v1/messages`)
with tool use and streaming, authenticated with `Authorization: Bearer <key>` (the SDK's
`authToken`, not `apiKey`, which would send `x-api-key`). Verified live with `bun run smoke:muse` (muse-spark-1.3: read_page then propose_edit).
Docs: dev.meta.ai/docs/coding-agents,
/docs/tool-calling. The key comes from `MUSE_API_KEY` (or `META_API_KEY`, the name the Muse CLI uses) in the
environment of `booksmith serve` / `booksmith ai`, else from those names in a `.env` in the
current folder (only the known names are read); it is never sent to the browser or written anywhere.

Without the key, chat is disabled: the Chat button is shown disabled with "Set MUSE_API_KEY
before running booksmith serve", the chat API answers 503 without calling out, and
`booksmith ai` fails with the same message. Reading, search and annotations are unaffected.
`cache_control` (prompt caching) is not relied on; whether Meta honours it is unverified.

## Security

The chat, changeset and save endpoints reuse M3's write guard (loopback Host, matching Origin,
JSON only, size cap) and refuse writes on a non-loopback host: a chat turn spends the reader's
API budget and a save writes files. Before the first chat in a book the panel shows a one-time
notice that the book's content will be sent to Meta's API (acknowledged per book in
`.booksmith/ai-notice`). Unsafe SVG is refused rather than rewritten (found while implementing 2.6): re-serialising a
diagram through the M1 sanitiser on every edit would silently drop features it does not keep
(such as `<style>`, which browsers do render for SVG images). Proposals and saves are checked
instead: scripts, `on*` handlers, `javascript:` and `data:text/html` links, `<foreignObject>`,
`<iframe>`, `<object>` and `<embed>` are refused with a message the model acts on, so files
change only by the edit itself (`src/changes/svg.js`). The chat
UI is a lazy chunk, like the review tools.

## Cost and limits

Per-turn token cap and per-session budget (config), shown in the panel. No content leaves the machine unless AI features
are used; the first use shows a one-time notice.
