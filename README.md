# Booksmith

[![Test Coverage][coverage_badge]][coverage_url]
[![Maintainability][maintainability_badge]][maintainability_url]

Booksmith is a versatile library and command-line tool designed to convert books between various formats using a simplified markdown folder structure as an intermediate representation.

## Quick Start

```bash
# Install
npm install -g booksmith

# Initialize a new book project
booksmith init --folder my-new-book

# Import from EPUB to Markdown
booksmith import --source book.epub --output ./markdown-book

# Compile a Markdown folder to EPUB
booksmith compile --format epub --input ./my-book --output ./my-book.epub
```

## Usage

### Command Line Interface

```bash
# Validate and inspect a book
booksmith inspect --source book.epub

# Clean up a messy EPUB
booksmith clean --source book.epub --output ./clean-book

# Preview book locally in a web browser (in progress)
booksmith serve --source ./my-book --port 3000
```

### API Usage

Booksmith provides a fluent API for programmatic book manipulation:

```javascript
import { book } from 'booksmith'

// Create an EPUB from a folder of Markdown files
await book().from('./my-book').bundle({ format: 'epub' }).to('./my-book.epub')

// Extract Markdown from an EPUB
await book().from('./book.epub').extract().to('./markdown-book')

// Validate an EPUB
const results = await book().from('./book.epub').validate({ strict: true }).getBook().validate()

// Clean up a book and convert to Gitbook format
await book().from('./messy-book.epub').clean().bundle({ format: 'gitbook' }).to('./clean-gitbook')
```

## Project Status

Legend:
- ✅ Complete
- 🚧 In Progress
- ⬜ Planned

Current status:
- ✅ `init`: Initialize a new book project
- ✅ `compile`: Compile book to EPUB/Gitbook format
- 🚧 `import`: Import from EPUB to Markdown structure
- 🚧 `serve`: Preview book locally in a web browser
- 🚧 `clean`: Clean and fix formatting issues
- ✅ `inspect`: Validate and inspect book content

### Supported Formats

**Import From**:
- ✅ EPUB
- ⬜ DOCX
- ⬜ PDF
- ⬜ GitBook

**Export To**:
- ✅ EPUB
- ⬜ GitBook

## Documentation

For comprehensive documentation, please see the [docs](docs/README.md) folder:

- [Complete Overview](docs/README.md)
- [Book Structure](docs/README.md#book-structure)
- [Requirements](docs/requirements.md)
- [Code Organization](docs/structure.md)
- [Implementation Plan](docs/plan.md)

## License

MIT

[coverage_badge]: https://api.codeclimate.com/v1/badges/2e17f2ef857dd66cc665/test_coverage
[coverage_url]: https://codeclimate.com/github/jerrythomas/booksmith/test_coverage
[maintainability_badge]: https://api.codeclimate.com/v1/badges/2e17f2ef857dd66cc665/maintainability
[maintainability_url]: https://codeclimate.com/github/jerrythomas/booksmith/maintainability