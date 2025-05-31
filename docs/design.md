# Booksmith Design Document

## Architecture Overview

Booksmith uses a format-centric architecture with a standardized Book format serving as the intermediate representation for all operations. This design enables clean conversion between formats and provides a consistent API for handling book content.

The core flow follows this pattern:

```
[source format] -> Book format -> [target format]
```

## Core Components

### Book Format

The Book format is our standardized intermediate representation with a consistent structure:

```javascript
/**
 * @typedef {Object} BookMetadata
 * @property {string} title - Book title
 * @property {string} author - Book author
 * @property {string} [description] - Book description
 * @property {string} [language='en'] - Book language code
 * @property {string} [publisher] - Book publisher
 * @property {string} [publicationDate] - Publication date
 * @property {string} [cover] - Path to cover image
 * @property {Object} [custom] - Additional custom metadata
 */

/**
 * @typedef {Object} BookContent
 * @property {string} file - Relative path to the content file
 * @property {string} title - Content title
 * @property {string} [content] - Actual content text
 * @property {number} [order] - Order in the book
 * @property {string} [type='md'] - Content type (md, html, etc)
 */

/**
 * @typedef {Object} BookAsset
 * @property {string} file - Relative path to the asset
 * @property {string} [id] - Asset identifier
 * @property {string} [type] - Asset MIME type
 * @property {Buffer|string} [content] - Asset content
 */

/**
 * @typedef {Object} Book
 * @property {BookMetadata} metadata - Book metadata
 * @property {BookContent[]} contents - Book contents
 * @property {BookAsset[]} assets - Book assets
 */
```

### Format Modules

Each format module handles conversion to and from our Book format:

```
src/formats/
  epub/             - EPUB format handling
  markdown/         - Markdown format handling
  pdf/              - PDF format handling (import only)
  word/             - Word format handling (import only)
```

Each format module exports an object with optional `importBook` and/or `exportBook` functions, depending on the capabilities of the format:

```javascript
// Example for a format supporting both import and export
export default {
  importBook(source, options) {
    // Convert from this format to Book format
  },
  
  exportBook(book, destination, options) {
    // Convert from Book format to this format
  }
};

// Example for a format supporting only import
export default {
  importBook(source, options) {
    // Convert from this format to Book format
  }
  // No exportBook function indicates export not supported
};
```

### Core Operations

Our core operations focus on manipulating the Book format:

```javascript
// Create a new empty book
function createBook(metadata = {}) { ... }

// Save a book to disk in our internal format
async function saveBook(book, path) { ... }

// Load a book from disk
async function loadBook(path) { ... }

// Validate a book
function validateBook(book, options = {}) { ... }

// Clean up a book (fix formatting, etc.)
function cleanBook(book, options = {}) { ... }
```

### Main API

The main API provides consistent functions for end users:

```javascript
// Import from any supported format to Book format
async function importBook(source, options = {}) { ... }

// Export from Book format to any supported format
async function exportBook(book, destination, options = {}) { ... }
```

## Directory Structure

```
src/
  formats/              - Format-specific modules
    epub/
      index.js          - Main exports (importBook, exportBook)
      opf.js            - OPF file handling
      toc.js            - TOC generation
    markdown/
      index.js          - Main exports
      converter.js      - Markdown conversion utilities
    pdf/
      index.js          - Import only
      parser.js         - PDF parsing utilities
  core/                 - Core functionality
    book.js             - Book creation and manipulation
    io.js               - Book storage (saveBook, loadBook)
  utils/                - Utility functions
    validator.js        - Validation utilities
    converter.js        - Shared conversion utilities
  index.js              - Main API
  cli.js                - CLI entry point
```

## Data Flow

### Import Flow

1. User calls `importBook(source, options)`
2. System determines appropriate format handler based on source
3. Format's `importBook` function converts to Book format
4. Book object is returned or saved to disk with `saveBook`

### Export Flow

1. User calls `exportBook(book, destination, options)` or loads with `loadBook`
2. System determines appropriate format handler based on destination or options
3. Format's `exportBook` function converts from Book format
4. Output is written to the destination

## CLI Commands

### Import Command

```bash
booksmith import --source book.epub --output ./my-book
```

Implementation:
```javascript
async function importCommand(source, output) {
  const book = await importBook(source);
  await saveBook(book, output);
}
```

### Export Command

```bash
booksmith export --format epub --input ./my-book --output ./book.epub
```

Implementation:
```javascript
async function exportCommand(input, output, format) {
  const book = await loadBook(input);
  await exportBook(book, output, { format });
}
```

### Validate Command

```bash
booksmith validate --source ./my-book
```

Implementation:
```javascript
async function validateCommand(source) {
  const book = await loadBook(source);
  const results = validateBook(book);
  displayResults(results);
}
```

## Extension Points

1. **New Formats**: Add new formats by creating a new directory in `src/formats/` with appropriate import/export functions

2. **Enhanced Validation**: Add format-specific validation rules in each format module

3. **Custom Transformations**: Add transformation functions to manipulate Book content

## Error Handling

- Format-specific errors are thrown by each format module
- Core functions validate inputs and handle edge cases
- All errors include context information for debugging
- CLI commands catch errors and display user-friendly messages

## Testing Strategy

1. **Unit Tests**: Test each function in isolation
   - Mock file system and external dependencies
   - Test edge cases and error conditions

2. **Integration Tests**: Test complete workflows
   - Convert between formats
   - Validate real book content
   - Test CLI commands end-to-end

3. **Format Tests**: For each supported format
   - Test import of valid and invalid files
   - Test export with various Book configurations
   - Compare roundtrip conversions

## Performance Considerations

- Stream large files when possible instead of loading into memory
- Use incremental processing for large books
- Optimize asset handling to avoid duplicate processing
- Consider parallel processing for independent operations