# Booksmith

Booksmith turns a folder of Markdown files into an EPUB, and is growing into a reader and review
workbench for Markdown + SVG documents (design docs, books, stories). See the
[roadmap](docs/roadmap.md) for where it is heading.

## Quick start

```bash
# Install
bun add -g booksmith

# Turn any folder of Markdown (+ SVG) into an EPUB and a reading site; broken links are warnings
booksmith build ./docs --epub ./docs.epub --site ./site

# Read it in the browser while you write: rebuilds and reloads as files change
booksmith serve ./docs

# Check a folder for problems: broken links and images, missing titles or cover
booksmith validate --source ./docs

# Start a new book project (writes book.json, which is optional)
booksmith init --folder my-book
```

## Commands

```bash
booksmith build [dir] --epub <file> --site <dir>   # build a folder (default .) into an EPUB and/or site
booksmith serve [dir] [--port 4321] [--poll] [--author <name>]  # live preview on 127.0.0.1, reloads on save
booksmith validate --source <dir>                  # broken links/images, missing titles or cover
booksmith review export [dir] [--status open] [--format md|json] [--output <file>]  # review packet
booksmith review list [dir]                        # annotations, their status and orphans
booksmith ai "<instruction>" [--folder <dir>] [--review-packet <file>] [--yes] [--git]  # Muse drafts edits (MUSE_API_KEY)
booksmith changes list [dir]                       # drafted and saved changesets
booksmith changes show <id> [dir]                  # a changeset's edits and decisions
booksmith changes undo <id> [dir]                  # restore the files a saved changeset changed
booksmith init --folder <dir>                      # new book project with book.json
booksmith export --source <dir> --output <file>    # older form of build (format from extension or --format)
booksmith clean --source <dir> [--output <dir>]    # trim metadata, tidy blank lines (unchanged files untouched)
booksmith import --source <file.epub> --output <dir>  # EPUB to a Markdown folder (broken until M6)
booksmith formats                                  # list import and export formats
```

`serve` reacts to the operating system's file events, which usually arrive within a second (on
macOS occasionally several). Add `--poll` to check for changes on a timer instead: it reloads
within a second every time, and it also works where file events are unavailable, such as network
drives, containers and sandboxes.

Every command exits with code 1 and prints `Error: <message>` to stderr when it fails.

## Book folder layout

```
my-book/
├── book.json            # { "metadata": { "title": "...", "author": "...", "cover": "cover.png" } }
├── contents/
│   ├── 01-preface.md
│   ├── 02-introduction.md
│   └── 03-chapters/
│       ├── 01-chapter-1.md
│       └── 02-chapter-2.md
├── style.css            # any other file is packaged as an asset
└── cover.png
```

Files are ordered by their numeric prefix. `book.json` is optional: without it the book title is
the first heading of the root `README.md`, or the folder name. Each chapter's title is its front
matter `title`, else its first `#` heading, else its file name (`03-chapter-one.md` → "Chapter one").
Each folder's `README.md` or `index.md` comes first. Dotfiles, `node_modules`, `dist` and any
pattern in a `.booksmithignore` file (gitignore syntax) are skipped.
A GitBook-style `SUMMARY.md` at the root, if present, sets the order and nesting instead; files
it does not list are added under "Other" and reported by `booksmith validate`.

SVG images can be inlined with `![Caption](diagram.svg){inline}` (or `svg: inline` in front matter).
Fenced ` ```mermaid ` blocks are rendered to SVG when the Mermaid CLI (`mmdc`, with its headless
Chrome) is installed; otherwise they stay as code and a warning is reported. All HTML and SVG is
sanitised.

## Library API

```javascript
import { loadBook, exportBook, validateBook } from 'booksmith'

const book = await loadBook('./my-book')
const { isValid, issues, warnings } = validateBook(book)
await exportBook(book, './my-book.epub', { format: 'epub' })
```

`runCLI(argv)` is also exported to run the command line in-process; it resolves to the exit code.

## Status

| Feature                                                                 | State                                                       |
| ----------------------------------------------------------------------- | ----------------------------------------------------------- |
| `build` any Markdown folder (book.json optional) to EPUB 3              | ✅ working; epubcheck-clean, including this repo's `docs/`  |
| Navigation from folders or `SUMMARY.md`; heading anchors; link checking | ✅ working                                                  |
| Inline SVG, Mermaid (with `mmdc`), sanitised HTML                       | ✅ working                                                  |
| `init`, `validate`, `formats`, `clean` (lossless), `export`             | ✅ working                                                  |
| `import` from EPUB                                                      | ❌ broken on real EPUBs (OPF parse mismatch); rebuilt in M6 |
| Reader site: TOC, search, deep links, themes, diagram zoom, live reload | ✅ working (M2)                                             |
| Review annotations in `serve`, `review export` / `review list`          | ✅ working (M3)                                             |
| AI-assisted editing                                                     | ⬜ planned (M4)                                             |

Milestones are described in [docs/roadmap.md](docs/roadmap.md) and specified as OpenSpec changes
under [openspec/changes](openspec/changes).

## Development

```bash
bun install
bun run test:ci   # vitest, including an epubcheck run (needs Java 11+)
bun run lint
```

## License

MIT
