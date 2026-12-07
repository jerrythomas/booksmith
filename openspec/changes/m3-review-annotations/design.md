# M3 design

## Record (one JSON object per line)

```json
{
  "v": 1,
  "id": "01JF…",
  "thread": "01JF…",
  "created": "2026-12-07T14:00:00Z",
  "author": "Jerry Thomas",
  "kind": "suggestion",
  "status": "open",
  "target": {
    "content": "02-architecture/01-data-flow",
    "heading": "queues",
    "quote": { "exact": "retries are unbounded", "prefix": "Today ", "suffix": " which" },
    "position": { "start": 812, "end": 833 },
    "svg": null
  },
  "body": "Cap at 5 and route to DLQ.",
  "replacement": "retries are capped at 5 and then dead-lettered"
}
```

Updates (status changes, edits) are appended as new lines with the same `id` and an
`op` field. The latest line wins. This keeps the file append-only and merge-friendly.

## Anchoring

- Positions are offsets into the **rendered plain text of the section**, not into the
  Markdown source, so formatting changes do not break anchors.
- Resolution order: exact quote inside the stored heading section → exact quote anywhere
  on the page (if unique) → fuzzy match (diff-match-patch, threshold 0.3) using
  prefix/suffix → `orphaned`.
- `src/review/anchor.js` is pure and unit-tested. The viewer uses the same module,
  bundled, to highlight anchors.

## Review packet (md)

```
# Review packet — Payments Platform (12 open)
## Data Flow › Queues  (02-architecture/01-data-flow.md#queues)
### R-01JF… suggestion — Jerry Thomas
> Today **retries are unbounded** which
Cap at 5 and route to DLQ.
Suggested: "retries are capped at 5 and then dead-lettered"
```

The JSON form carries the same fields plus `source` = the file path. M4 uses it as
machine input.
