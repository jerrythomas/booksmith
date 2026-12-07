# M3 — Review: notes, comments, and a consolidated review packet

## Why

Reading design docs leads to feedback, such as "this contradicts §2" or "diagram is
missing the cache". Today that feedback lives in chat threads or someone's head. It
should be attached to the exact text or diagram, survive later edits, and be exportable
as one packet for a colleague or an AI to act on (M4).

## What changes

- In `serve` mode the reader can select text (or click an SVG element) and add an
  **annotation**: kind `comment | suggestion | question | note`, a body (Markdown),
  optional proposed replacement text, and a status `open | resolved | wontfix`.
  Replies form threads.
- Annotations are stored as sidecar JSONL in `<book>/.booksmith/annotations/<contentId>.jsonl`,
  which is diffable and committed with the docs.
- Anchoring follows the W3C Web Annotation model: `TextQuoteSelector` (exact + prefix/suffix)
  plus `TextPositionSelector`, scoped to `contentId` + `headingId`. SVG targets use
  `{ svg: assetPath, elementId | textContent }`. Anchors are re-resolved on every render.
  An annotation that cannot be resolved is marked `orphaned` and listed. It is never dropped.
- Side panel: list/filter by page, status and kind; jump to an anchor; resolve.
- `booksmith review export <folder> [--status open] [--format md|json]` writes a
  **review packet**: grouped by page and section, with the quoted context, the comment,
  any suggestion, the author and a stable id. The packet is designed to be pasted into an
  AI or attached to a PR. `booksmith review list` prints a summary.
- Author identity: `git config user.name` by default, or `--author` / `BOOKSMITH_AUTHOR`.

## Impact

- Capabilities: `review-annotations` (ADDED), `cli` (ADDED `review`)
- New dependency: `diff-match-patch` 1.0.5 (fuzzy re-anchoring); ULIDs are generated in-house
- serve gains `GET/POST/PATCH /_booksmith/api/annotations`
- Annotation ids are ULIDs; schema version `1` is stored on every record

## Success measure

Re-anchoring succeeds for ≥ 95 % of annotations on a corpus of 40 annotations after
scripted edits elsewhere in the same file. 100 % of annotations whose quoted text was
deleted become `orphaned`, and none are silently dropped. A JSON packet read back and
exported again is byte-identical.
