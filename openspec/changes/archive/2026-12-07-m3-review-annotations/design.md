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

Ids are ULIDs generated in `src/review/ulid.js` (48-bit time + 80 random bits, Crockford
base32) rather than a dependency.

## Anchoring

- Positions are offsets into the **rendered plain text of the section**, not into the
  Markdown source, so formatting changes do not break anchors. The section text is the
  concatenation of every text node after the section's heading and before the next heading,
  excluding heading text and anything inside an inline `<svg>`. Node (from the rendered hast)
  and the browser (from the article DOM, which is the same HTML) therefore compute identical
  offsets. The lead section before the first heading has heading `null`.
- Resolution order: exact quote inside the stored heading section (prefix/suffix break ties)
  → exact quote anywhere on the page (if unique or clearly best by context) → fuzzy match
  (diff-match-patch, ≤ 30 % edits) **in the stored section only**, accepted only when the
  text on both sides still shares ≥ 8 characters with the recorded prefix and suffix →
  `orphaned`. Diagram targets store `svg: { label, source, elementId, text }` and are found by
  element id, else by the element's text, within diagrams of the same label (inline SVG) or
  source (SVG image, annotated as a whole); inline SVG ids carry the page's `svgN-` prefix.
  (Found while implementing task 2: fuzzy matching across sections, or without
  both neighbours, re-attached 9 of 40 deleted quotes to similar list items and headings.)
- `src/review/anchor.js` is pure and unit-tested. The viewer uses the same module,
  bundled, to highlight anchors. Fuzzy matching uses `diff-match-patch` 1.0.5 (2020).

## Serve API and security

- `GET /_booksmith/api/annotations?content=<id>` lists folded records with their resolved
  anchors; `POST` creates (or replies); `PATCH /_booksmith/api/annotations/<id>` changes
  status or body. Writes are appended to the sidecar JSONL.
- Any web page the reader has open can send requests to `127.0.0.1`, so loopback binding is
  not enough. Writes are refused (403) unless the `Origin` header equals the preview's own
  origin, and refused (415) unless `Content-Type` is `application/json`, a type browsers
  never send cross-origin without a CORS preflight the server never approves. Bodies over
  64 KB are refused (413). Writes are refused when the preview is bound to a non-loopback
  host.
- Only `serve` has the API. Pages from `build --site` carry no `live` flag, and the viewer
  shows no annotation UI for them.

## Viewer (task 6)

Only under `serve` (pages carry `live`). Text highlights use the CSS Custom Highlight API and
diagram elements get `data-annotated`, so the article's DOM and its section offsets never change.
The server resolves anchors; the browser only maps `{ heading, start, end }` to a range
(`src/review/dom.js`). Diagram elements are picked in the lightbox. The review tools are a lazy
chunk; the viewer entry is named by its content hash (`viewer-<hash>.js`) so the chunk imports the
very URL the page loaded, avoiding a second copy of the runtime.

## Review packet (md)

One `##` per page (with its source file), `###` per section (with its `#anchor`), `####` per
thread: id, kind, author, quote in context, body, suggestion and replies. Orphaned entries are
marked. `booksmith review list` prints one line per thread and totals per status and orphans.

```
# Review packet — Payments Platform (12 open)
## Data Flow › Queues  (02-architecture/01-data-flow.md#queues)
### R-01JF… suggestion — Jerry Thomas
> Today **retries are unbounded** which
Cap at 5 and route to DLQ.
Suggested: "retries are capped at 5 and then dead-lettered"
```

The JSON form carries the same fields plus `source` = the file path. M4 uses it as
machine input. It is lossless: `readPacket(json)` followed by `packetJson(...)` gives the
same bytes (no import command; the round trip is a library guarantee, tested).
