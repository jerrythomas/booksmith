# Booksmith Source Code

This directory contains the source code for the Booksmith library, which provides functionality for converting between different book formats with a standardized Book format as the intermediate representation.

## Directory Structure

- **core/** - Core functionality for working with the Book format

  - `book.js` - Book creation and manipulation functions
  - `io.js` - Book storage (saveBook, loadBook)

- **formats/** - Format-specific modules

  - **epub/** - EPUB format support
    - `index.js` - Main exports (importBook, exportBook)
    - `import.js` - EPUB import functionality
    - `export.js` - EPUB export functionality
    - `opf.js` - OPF file handling
    - `toc.js` - Table of Contents generation
  - **markdown/** - Markdown format support (future)
  - **pdf/** - PDF format support (future, import only)

- **utils/** - Utility functions

  - `file.js` - File system utilities
  - `validator.js` - Validation utilities

- `index.js` - Main library entry point
- `cli.js` - Command-line interface

## Core Flow

Booksmith follows a simple transformation pipeline:

```
[source format] -> Book format -> [target format]
```

## Main API

```javascript
// Import a book from a supported format
const book = await importBook('path/to/book.epub')

// Save the Book format to disk
await saveBook(book, 'book-directory')

// Load a Book from disk
const loadedBook = await loadBook('book-directory')

// Validate the Book
const validationResults = validateBook(book)

// Clean up the Book
const cleanedBook = cleanBook(book)

// Export the Book to a supported format
await exportBook(book, 'path/to/output.epub')
```

## CLI Commands

```bash
# Initialize a new book
booksmith init --folder ./my-book

# Import from EPUB
booksmith import --source book.epub --output ./my-book

# Export to EPUB
booksmith export --source ./my-book --output book.epub

# Validate a book
booksmith validate --source ./my-book

# Clean up a book
booksmith clean --source ./my-book --output ./cleaned-book

# List supported formats
booksmith formats
```
