# Proposal

## Why

The 30-book real-library check (M6 task 6.6) left two rough edges in imported books:

- Assets land wherever the source package kept them: some at the book root next to the pages,
  others under `Images/`, `Styles/`, `OPS/images/` or `OEBPS/fonts/`. Booksmith's own convention
  (see the `book_with_cover` fixture) keeps assets under `assets/`, and a book root cluttered
  with `cover.jpeg`, `stylesheet.css` and image files is harder to edit.
- Many imported pages have no top-level heading, because the book sets its chapter titles as
  images or as smaller headings. The reading site then shows no title for those pages, which is
  poor for readers and for accessibility (a page without an `h1`).

## What Changes

- Import writes every extracted asset under `assets/`, keeping its relative folder structure
  below that (`images/a/fig.png` → `assets/images/a/fig.png`). Image references, the cover in
  `book.json` and the import's path containment check follow the new paths.
- The reading site shows the page's title as its top-level heading when the rendered page has
  no `h1` of its own. The heading sits above the article, so review annotations (which anchor
  to the article's text) are unaffected.
- **BREAKING** (imported books only): the asset layout of newly imported books changes. Books
  imported earlier are not migrated; they keep working because their links are relative.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `epub-import`: assets are extracted under `assets/`.
- `reader-site`: pages without an `h1` show the page title as their heading.

## Impact

- Code: `src/formats/epub/convert.js` (`assetPath`), `viewer/Shell.svelte` and the prebuilt
  viewer bundle under `src/assets/viewer/`.
- Tests: `spec/formats/epub/convert.spec.js`, `spec/formats/epub/import.spec.js`,
  `spec/viewer/shell.spec.js`.
- No new dependencies.
