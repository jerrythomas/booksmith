# Booksmith

[![Test Coverage][coverage_badge]][coverage_url]
[![Maintainability][maintainability_badge]][maintainability_url]

A toolkit for writing, converting, and publishing books in various formats, with focus on EPUB and Gitbook output.

## Features

- **Fluent API**: Chainable API for easy integration in your workflows
- **Format Conversion**: Convert between EPUB and Markdown with proper structure preservation
- **Content Organization**: Auto-organize content into a structured book
- **EPUB Validation**: Ensure your EPUB conforms to standards
- **Clean Formatting**: Fix and improve document formatting and structure

## Installation

```bash
# Install globally
npm install -g booksmith

# Or use with npx
npx booksmith <command>
```

## CLI Usage

### Initialize a new book project

```bash
booksmith init --folder my-new-book
```

### Compile a Markdown folder to EPUB

```bash
booksmith compile --format epub --input ./my-book --output ./my-book.epub
```

### Import from EPUB to Markdown

```bash
booksmith import --source book.epub --output ./markdown-book
```

### Validate and inspect a book

```bash
booksmith inspect --source book.epub
```

### Clean up a messy EPUB

```bash
booksmith clean --source book.epub --output ./clean-book
```

## API Usage

Booksmith provides a fluent API for programmatic book manipulation:

```javascript
import { book } from 'booksmith';

// Create an EPUB from a folder of Markdown files
await book()
  .from('./my-book')
  .bundle({ format: 'epub' })
  .to('./my-book.epub');

// Extract Markdown from an EPUB
await book()
  .from('./book.epub')
  .extract()
  .to('./markdown-book');

// Validate an EPUB
const results = await book()
  .from('./book.epub')
  .validate({ strict: true })
  .getBook()
  .validate();

// Clean up a book and convert to Gitbook format
await book()
  .from('./messy-book.epub')
  .clean()
  .bundle({ format: 'gitbook' })
  .to('./clean-gitbook');
```

## Supported Formats

### Input Formats
- Markdown project directories
- EPUB files

### Output Formats
- EPUB
- Gitbook

## Project Status

- ✅ `init`: Initialize a new book project
- ✅ `compile`: Compile book to EPUB/Gitbook format
- 🚧 `import`: Import from EPUB to Markdown structure
- 🚧 `serve`: Preview book locally in a web browser
- 🚧 `clean`: Clean and fix formatting issues
- ✅ `inspect`: Validate and inspect book content

## Documentation

See the [full documentation](docs/README.md) for more details:

- [Requirements](docs/requirements.md): Supported formats and features
- [Structure](docs/structure.md): Code organization
- [Implementation Plan](docs/plan.md): Development roadmap

## License

MIT

[coverage_badge]: https://api.codeclimate.com/v1/badges/2e17f2ef857dd66cc665/test_coverage
[coverage_url]: https://codeclimate.com/github/jerrythomas/booksmith/test_coverage
[maintainability_badge]: https://api.codeclimate.com/v1/badges/2e17f2ef857dd66cc665/maintainability
[maintainability_url]: https://codeclimate.com/github/jerrythomas/booksmith/maintainability