# M4 — Chat with your docs: AI-proposed edits, reviewed and saved

## Why

The aim is to refine design docs by conversation, for example "add a retry section to
Data Flow and update the diagram" or "address all open review comments on Architecture".
The edits should land in the real `.md`/`.svg` sources, and the site should re-render
straight away. The AI must never silently rewrite files: a human reviews every change.

## What changes

- **Chat panel** in `serve`: a conversation scoped to the current page, a selection, or
  the whole book. It can attach the M3 review packet ("fix these comments").
- **Agent loop** (`src/ai/`): Muse, through Meta's Model API in the Anthropic Messages format
  (`https://api.meta.ai`, `Authorization: Bearer $MUSE_API_KEY`), with tool use. Read tools:
  `list_pages`, `read_page`, `read_asset`, `search`, `list_annotations`. Write intent goes
  only through `propose_edit({ path, old_string, new_string })` and
  `propose_file({ path, content })` (for new pages or SVGs). These tools _record_ edits into a
  **changeset**; they do not write to disk.
- **Change pipeline** — draft → review → save:
  1. _Draft_: changeset = ordered edits + summary + linked annotation ids. A preview
     render of the affected pages is shown with the changes applied (nothing written yet).
  2. _Review_: per-file diff (rendered view and source view). Accept or reject per hunk or
     per file. Follow-up chat messages can revise the draft.
  3. _Save_: apply atomically (temp file + rename). Back up the originals to
     `.booksmith/history/<changesetId>/`. With `--git`, create one commit
     (`docs: <summary>` + `Changeset: <id>`). Mark the linked annotations `resolved`.
     The watcher then re-renders.
- `booksmith changes list|show|undo <id>`. Undo restores from history.
- The same pipeline works headless: `booksmith ai "<instruction>" --folder . [--review-packet p.json] [--yes]`
  writes a changeset file for CI/PR use. It applies the changeset only with `--yes`.

## Impact

- Capabilities: `ai-editing` (ADDED), `change-pipeline` (ADDED)
- New deps: `@anthropic-ai/sdk` 1.12.0 (a Messages client; pointed at Meta's API), `diff` 9.0.0
- Config: `MUSE_API_KEY` set before `booksmith serve` / `booksmith ai` (AI features only; chat
  is disabled without it), model `muse-spark-1.3` by default (`--model` or `BOOKSMITH_MODEL`),
  with a max tokens guard per turn
- Alternative considered: WebLLM (in-browser, WebGPU). Not built now: multi-GB model downloads
  and much weaker tool calling; the agent loop's client is one module, so it can be added later.

## Success measure

- Security tests: every path escape attempt (`../`, absolute paths, symlinks out of the
  root) is rejected; no AI-produced SVG survives with script vectors (M1 sanitiser);
  no file changes before Save.
- End-to-end with a recorded API fixture: "address comment R-x" → changeset → accept →
  file changed → annotation resolved → page reloaded.
- Every saved changeset can be undone (byte-identical restore).
