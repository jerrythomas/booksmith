# M7 — Reading options: themes, pages and readable text

## Why

The reading site is built for documents: one sans-serif column that scrolls, a light and a dark
theme, and a plain contents list. Novels, stories and imported EPUBs read better the way
bookdown, Apple Books or Kindle show them: a warm page, a book face, text at a size and width the
reader chooses, and pages that turn instead of an endless scroll.

## What changes

- **Reading settings** (a "Reading" button in the header opens a panel; settings are remembered
  per reader and applied before the page paints, so it never flashes):
  - **Theme**: Light, Sepia, Dark. Sepia is a Rokkit skin (warm paper, brown ink), so every
    component follows it.
  - **Layout**: Scroll (today's page), One page, Two pages. One/Two pages lay the chapter out
    as pages that turn with ← → / PageUp PageDown, Space, a click or tap on the page edge, or the
    buttons under the page; "page 3 of 12" shows where you are. Two pages shows an open-book
    spread on wide screens and falls back to one page where it does not fit.
  - **Text**: size (five steps), line width (narrow, medium, wide), and face (serif or sans).
- **Readable text by default**: a comfortable measure and line height, headings in the ink
  colour (not link colour), and figures that never split across pages.
- **Contents**: long titles wrap instead of being cut, the current page is marked clearly
  (colour and bar, not just weight) and scrolled into view, and the list scrolls on its own
  beside the page. In page layouts the contents and outline open from the header, so the page
  gets the width.
- Deep links, search results, the outline and annotations keep working in page layouts: a link to
  a heading turns to the page it is on. Emaki pages keep their own horizontal track.

## Impact

- Capabilities: `reader-site` (ADDED requirements)
- Viewer: `src/formats/site/reading.js` (settings + persistence, shared with the builder), `viewer/pages.js` (pagination),
  `viewer/Reading.svelte` (panel), Rokkit `skins` in `viewer/rokkit.config.js`, CSS
- The EPUB is unchanged: reading systems already offer themes, sizes and pages, and Booksmith's
  EPUB sets no colours or sizes that would fight them.
- No new dependencies.

## Success measure

Every setting survives a reload and applies before first paint (no flash, measured by a
screenshot of the first frame); in Two pages at 1440 px a chapter shows two pages side by side and
every page is reachable by keyboard; a deep link to a heading opens on the page holding it; the
reduced-motion preference turns page-turn animation off; text contrast is at least 4.5:1 in all
three themes.
