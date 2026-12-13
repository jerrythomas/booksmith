# Booksmith Roadmap — from converter to reading & review workbench

Status as of 2026-12-07, branch `feature/restructure`. Every claim in §2 was checked
by running the code (`pnpm run test:ci`, `node src/cli.js …`, and the API directly).

## 1. Goal

Point Booksmith at **any folder of Markdown (+ SVG/images)** — design docs, a book,
a story — and:

1. **Build** an EPUB and/or a static reading site with a TOC tree, full-text search,
   deep links to sections, and properly rendered SVG.
2. **Read & review** in the browser: highlight text, leave notes/comments, and export
   them as one consolidated _review packet_ for a human or an AI to act on.
3. **Edit by conversation**: a chat panel where an AI proposes changes to the
   underlying `.md`/`.svg`; you review the diff and accept or reject it. Accepted
   changes are saved to disk (optionally as git commits), and the site re-renders live.
4. **Emaki** (bonus): horizontal picture-scroll pages for interactive, illustrated stories.

The pipeline the user sees: **build → read → review → (AI) propose → accept → save → rebuild.**

## 2. Current state — what is done, what is broken

### Works today

| Area                                                                                             | Evidence                                            |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| Folder scan → in-memory Book (`metadata/contents/assets`), numeric-prefix ordering, front matter | `src/core/book.js` `scanBookFolder`, 25 tests green |
| OPF metadata/manifest/spine generation                                                           | `src/formats/epub/opf.js`, 24 tests                 |
| Format registry (`importBook`/`exportBook`/`detectFormat`)                                       | `src/formats/index.js`, 14 tests                    |
| EPUB3 `nav.xhtml` parsing incl. nested lists                                                     | `src/formats/epub/navigation.js`, 17 tests          |
| EPUB2 NCX parsing                                                                                | implemented but **uncommitted** (working tree)      |
| CLI skeleton: `init`, `import`, `export`, `validate`, `clean`, `formats`                         | `src/cli.js`, 11 tests                              |

Test suite: **197 passed / 5 failed**, with 2 failing files:

- `spec/navigation.spec.js`: syntax error, so the suite cannot be parsed at all.
- `spec/ncx-parser.spec.js`: uses `vi.mocked(JSDOM)` without importing `JSDOM`.

### Broken or missing (gaps)

| #   | Gap                                                                                                                                                                                                                                                                                     | Severity                  | Evidence                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ----------------------------------------------------------- |
| G1  | **EPUB export produces an invalid EPUB**: raw `.md` zipped and declared `application/xhtml+xml`. The md→xhtml step was lost in the restructure (legacy `src/converter.js` had it).                                                                                                      | Critical                  | unzip of exported fixture                                   |
| G2  | `booksmith export` resolves assets against **cwd** (CLI never passes `source`), fails with `ENOENT …/style.css`, and leaves an empty **directory** named after `--output`                                                                                                               | Critical                  | `node src/cli.js export -s spec/fixtures/minimal -o x.epub` |
| G3  | CLI errors exit 0 (`process.exit(1)` commented out); `src/index.js` imports `runCLI`, which `cli.js` does not export                                                                                                                                                                    | High                      | `src/cli.js`, `src/index.js:31`                             |
| G4  | OPF defects: asset `id="undefined"`, `dcterms:modified` emitted twice (one with a JS `Date.toString()`)                                                                                                                                                                                 | High                      | exported `content.opf`                                      |
| G5  | Titles fall back to lowercase filename (`preface`) instead of the first `# Heading`                                                                                                                                                                                                     | Medium                    | `loadBook` output                                           |
| G6  | A folder without `book.json` is rejected, so a plain docs folder cannot be used                                                                                                                                                                                                         | High (blocks goal)        | `export -s docs`                                            |
| G7  | No shared render pipeline: no heading anchors, no `.md`→page link rewriting, no SVG handling (`svg` missing from `contentTypes`), no sanitisation                                                                                                                                       | High (blocks goal)        | `src/constants.js`                                          |
| G8  | Two parallel codebases: legacy `src/{book,epub,export,converter,utils,parser,init,types}.js` still tested alongside `src/core` + `src/formats`. `core/book.js` duplicates `saveBook`/`loadBook` from `core/io.js`. `init.js` writes `metadata.json` while the loader reads `book.json`. | Medium                    | specs import both trees                                     |
| G9  | EPUB import is lossy: `htmlToMarkdown` returns `body.textContent` (drops headings, links, images); the parsed TOC is not wired into import                                                                                                                                              | Medium (not on goal path) | `src/formats/epub/import.js:68`                             |
| G10 | Tests mutate fixtures: `spec/fixtures/Test Book.epub` is modified in the working tree                                                                                                                                                                                                   | Low                       | `git status`                                                |
| G11 | No `serve`, no site output, no search, no live reload                                                                                                                                                                                                                                   | Goal                      | —                                                           |
| G12 | No annotations/comments model or export                                                                                                                                                                                                                                                 | Goal                      | —                                                           |
| G13 | No AI edit loop, changesets, diff review, or save                                                                                                                                                                                                                                       | Goal                      | —                                                           |
| G14 | No emaki layout                                                                                                                                                                                                                                                                         | Bonus                     | —                                                           |
| G15 | Docs drift: README lists `compile`/`inspect` (these do not exist) and the fluent `book().from()` API (not the current design). Both `bun.lockb` and `pnpm-lock.yaml` are committed.                                                                                                     | Low                       | `README.md`, root                                           |

## 3. Roadmap

Each milestone is one OpenSpec change under `openspec/changes/`. It is shippable on
its own, and its exit criteria are things you can measure.

| M      | Change                          | Delivers                                                                                                                                                            | Exit criteria (measured)                                                                                                                           | Depends |
| ------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| **M0** | `m0-stabilize-pipeline`         | Green suite, a valid EPUB from a folder, CLI exit codes, legacy tree removed, NCX work committed                                                                    | `test:ci` 0 failures; exported fixture passes `epubcheck` with 0 errors; `export` exits ≠0 on error                                                | —       |
| **M1** | `m1-folder-as-book`             | Zero-config loading of any md folder; one **render pipeline** (md → HTML with anchors, rewritten links, SVG, sanitisation) shared by EPUB and the site              | `booksmith build ./docs --epub` works on this repo's `docs/` with no `book.json`; 0 broken internal links reported                                 | M0      |
| **M2** | `m2-reader-site`                | `booksmith build --site` (static) and `booksmith serve` (live reload): TOC tree, search, deep links, prev/next, light/dark                                          | search returns the right section for 10 seeded queries; reload happens < 1 s after a save; usable at 400 px width                                  | M1      |
| **M3** | `m3-review-annotations`         | Highlight + comment in the browser; sidecar storage; `booksmith review export` produces a consolidated packet (md + json)                                           | annotations survive an unrelated edit to the same file (re-anchoring ≥ 95 % on the test corpus); packet round-trips                                | M2      |
| **M4** | `m4-ai-chat-editing`            | Chat panel → AI proposes a **changeset** (md/svg edits) → diff review → accept/reject → save (optional git commit) → live re-render. Can consume M3 review packets. | no write outside the book root (tested); every accepted change is reversible via git or a backup; the end-to-end "fix comment #3" scenario passes  | M2, M3  |
| **M5** | `m5-emaki-stories`              | `layout: emaki` pages: horizontal scroll, scenes, SVG panels, optional branching; sequential fallback in EPUB                                                       | sample story renders in the site and in EPUB; keyboard navigable                                                                                   | M1, M2  |
| **M6** | `m6-epub-import-fidelity`       | Faithful EPUB → Markdown import: formatting kept (turndown), TOC-driven split incl. fragments, preserved asset paths, rewritten links, full metadata                | import → load → export round trip passes epubcheck with TOC titles in the same order; plain-text conservation invariant holds                      | M0, M1  |
| **M7** | `m7-reading-options`            | Reading settings: light/sepia/dark, scroll / one page / two-page spread, text size, line width, serif/sans; readable contents                                       | settings apply before first paint; every page of a spread reachable by keyboard; deep links land on the right page; contrast ≥ 4.5:1 in all themes | M2      |
| **M8** | `m8-figures-and-charts`         | Numbered, captioned figures and tables with `@fig:` references; ` ```chart ` JSON specs rendered at build time to static SVG with `@rokkit/chart`                   | ten-chart sample builds for site and EPUB; epubcheck 0 errors; references resolve in both                                                          | M1      |
| **M9** | `m9-emaki-json-and-epub-motion` | Emaki stories from JSON, chart scenes, and script-free CSS motion in the EPUB                                                                                       | JSON story renders like its directive twin; EPUB passes epubcheck and plays motion in Apple Books; static readers show every element               | M5, M8  |

M0–M6 are done and archived. M7–M9 were planned on 2026-12-13 from a request for bookdown /
Apple Books style reading, JSON charts and JSON emaki; their decisions (static SVG charts, CSS-only
EPUB motion, paginated spreads, reading options first) are recorded in each proposal.

M6 (EPUB import fidelity) was queued and replaced `.rules/design/epub/tracking.md`. It depends
only on M0 and M1, so it can run in parallel with M2–M5. The NCX parser it needs is committed in M0.

## 4. Architecture direction

```
 folder/ ──► Loader (M1) ──► Book model ──► Render pipeline (M1) ──┬─► EPUB exporter (M0/M1)
  *.md *.svg   zero-config     + nav tree     unified/remark/rehype  ├─► Site builder (M2) ──► static dist/
  book.json?                                  anchors, links, svg,   └─► Search index (M2)
                                              sanitize
                                                                     serve (M2): http + SSE live reload
                                                                       ├─ /api/annotations (M3) ─► .booksmith/annotations/*.jsonl
                                                                       └─ /api/chat (M4) ─► Muse ─► Changeset ─► review ─► save ─► watcher ─► rebuild
```

Principles:

- **Sources on disk are the single source of truth.** The site, the EPUB, the
  annotations index and the search index are all derived from them. The AI never
  writes files directly; it produces a changeset that a human accepts.
- **One render pipeline** for every output, so the EPUB and the site never disagree.
- **Local-first.** `serve` binds to `127.0.0.1`, annotations live in the repo next to
  the docs (git-friendly), and the API key comes from the environment.

## 5. Decisions needed (each has a recommendation)

1. **Viewer UI stack.** Decided (2026-12-07): Svelte 5 + Rokkit. Pages are server-rendered at
   build time and hydrated by a prebuilt client bundle shipped in the package; see the M2
   design.
2. **Annotation storage.** Recommended: sidecar `.booksmith/annotations/<file>.jsonl`
   inside the book folder, committed with the docs. Alternative: a single SQLite file.
3. **AI provider.** Decided (2026-12-07): Muse through Meta's Model API, in the Anthropic
   Messages format at `https://api.meta.ai` with tool use. Default model `muse-spark-1.3`
   (`--model`); `MUSE_API_KEY` from the environment, chat disabled without it. WebLLM
   (in-browser) noted as a possible later alternative.
4. **"Save" semantics.** Recommended: write the files, and with `--git` also make one
   commit per accepted changeset (message = the change summary).
5. **Package manager.** Decided: bun (switched from pnpm on 2026-12-07; `bun.lock`,
   `packageManager: bun@1.4.4`, CI uses `oven-sh/setup-bun`).

## 6. Spec index

- `openspec/config.yaml` — project context and rules OpenSpec feeds to agents
- `openspec/changes/m0-stabilize-pipeline/`
- `openspec/changes/m1-folder-as-book/`
- `openspec/changes/m2-reader-site/`
- `openspec/changes/m3-review-annotations/`
- `openspec/changes/m4-ai-chat-editing/`
- `openspec/changes/m5-emaki-stories/`
- `openspec/changes/m6-epub-import-fidelity/`
