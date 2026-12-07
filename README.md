# Booksmith

Booksmith turns a folder of Markdown files into an EPUB, and is growing into a reader and review
workbench for Markdown + SVG documents (design docs, books, stories). See the
[roadmap](docs/roadmap.md) for where it is heading.

## Quick start

```bash
# Install
bun add -g booksmith

# Create a new book project (writes book.json)
booksmith init --folder my-book

# Build an EPUB from a book folder
booksmith export --source ./my-book --output ./my-book.epub

# Check a book folder for problems (exits 1 when the book is invalid)
booksmith validate --source ./my-book
```

## Commands

```bash
booksmith init --folder <dir>                      # new book project with book.json
booksmith export --source <dir> --output <file>    # build an EPUB (format from the extension or --format)
booksmith validate --source <dir>                  # report missing titles, content, cover image
booksmith clean --source <dir> --output <dir>      # trim metadata, fill missing titles, tidy blank lines
booksmith import --source <file.epub> --output <dir>  # EPUB to a Markdown folder (broken until M6)
booksmith formats                                  # list import and export formats
```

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

| Feature                                   | State                                                         |
| ----------------------------------------- | ------------------------------------------------------------- |
| `init`, `validate`, `formats`             | ✅ working                                                    |
| `export` to EPUB 3                        | ✅ working, validated with W3C epubcheck in the tests         |
| `clean`                                   | ⚠️ rewrites front matter in place; use `--output` (fix in M1) |
| `import` from EPUB                        | ❌ broken on real EPUBs (OPF parse mismatch); rebuilt in M6   |
| Any Markdown folder without `book.json`   | ⬜ planned (M1)                                               |
| Reader site with TOC, search, live reload | ⬜ planned (M2)                                               |
| Review comments and AI-assisted editing   | ⬜ planned (M3, M4)                                           |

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
