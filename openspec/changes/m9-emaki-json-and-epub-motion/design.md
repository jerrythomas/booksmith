# M9 design — JSON emaki, chart scenes, EPUB motion

## JSON stories

- A page opts in with front matter `emaki: story.json` (implies `layout: emaki`); the file is a
  book asset, resolved against the page like an image. (A separate `*.emaki.json` page type is not
  added: one way in keeps the loader, the navigation and saving unchanged.)
- Shape (published as `src/assets/emaki.schema.json`, JSON Schema 2020-12):
  `{ scenes: [{ id, title?, bg?, bgAlt?, width?, transition?, text?, chart?, layers?: [{ x, y, depth?,
  image?, alt?, text?, chart? }], choices?: { prompt?, options: [{ label, to }] } }] }`.
  `text` is Markdown; `chart` is an M8 chart spec (JSON object, `data` inline or a file).
- **Validation** is hand-written to the schema (no new dependency): types, required scene ids,
  slug ids, unique ids, numeric ranges, choices pointing at existing scenes. Problems are render
  warnings naming the file and path (`scenes[2].layers[0].x: must be between 0 and 1`); an invalid
  story renders the page's own Markdown and a short notice instead of scenes.
- **Rendering**: the story becomes the equivalent directive Markdown (scenes in 5-colon fences,
  layers and choices in 4, so Markdown text cannot close them) appended to the page body, and
  goes through the M5 emaki renderer. This expansion happens inside `createRenderer` (and so for
  the link index, search, validate and both targets); the page's file on disk is never changed.

## Chart scenes

- A ` ```chart ` block may sit in a scene or a layer (directive pages) or be given as `chart` (JSON).
- On emaki pages each chart's data marks (bars, slices, points, lines, areas) get
  `data-reveal="rise"` (`fade` for lines and areas) and `data-reveal-step="n"` (0–11, in drawing
  order), so the chart builds up as its scene arrives: scroll-driven on the site (M5 reveal CSS,
  with a per-step delay), on page open in the EPUB. The sanitiser learns `data-reveal-step`
  (integers 0–11). Charts on ordinary pages are unchanged. (A chart built up across several scenes
  is not part of M9.)

## EPUB motion (no scripts)

- Emaki pages link a generated stylesheet `_booksmith/emaki.css` (packaged once when the book has
  an emaki page): inside `@media (prefers-reduced-motion: no-preference)`, `[data-reveal]` elements,
  fade scenes' text and layers with a depth get time-based `@keyframes` animations that run when
  the page opens; `[data-reveal-step="n"]` adds `n × 120 ms` delay (attribute selectors, not
  custom properties). Animations only ever start *from* a hidden state (`animation-fill-mode:
  backwards`), so a reader without CSS animation shows every element at rest.
- The same file sets a calm static scene layout for EPUB (background as a full-width figure,
  layers as floated insets).
- epubcheck stays at 0 errors; nothing scripted is added.

## Samples and checks

- `spec/fixtures/emaki-json/` is the JSON twin of `spec/fixtures/emaki-story/`: rendered, both give
  the same scenes, text, layers, choices and links.
- `examples/data-story/`: a JSON story whose scenes hold charts.
- Motion in the EPUB is checked by opening the packaged XHTML in Playwright WebKit (Apple Books'
  engine): animations are present with motion allowed and absent with reduced motion. A check in
  Apple Books itself is manual and is recorded separately.
