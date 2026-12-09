# Booksmith Code Structure

## Overview

The Booksmith project is organized using a modular, format-centric architecture with a functional API design. This document outlines the code structure and organization to support the project's requirements, focusing on conversion between formats with a standardized Book format as the intermediate representation.

The core flow follows this pattern:

```
[source format] -> Book format -> [target format]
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

## Functional API Design

The Booksmith API uses a functional approach with the "Book" format as the central data structure:

```javascript
// Import from an existing format to Book format
const book = await importBook('path/to/source.epub')

// Save the Book format
await saveBook(book, 'book-directory')

// Load a Book from disk
const loadedBook = await loadBook('book-directory')

// Process the Book
const validatedBook = validateBook(book)
const cleanedBook = cleanBook(book)

// Export from Book to an output format
await exportBook(book, 'path/to/output.epub', { format: 'epub' })
```

### Core Functions

The main functions in the API work with the Book format:

```javascript
/**
 * Import from an external format to Book format
 *
 * @param {string} source - Source path
 * @param {Object} options - Import options
 * @returns {Promise<Book>} - A Book object
 */
async function importBook(source, options = {}) {
  /* Determine format and use appropriate importer */
}

/**
 * Export from Book format to an external format
 *
 * @param {Book} book - Book object
 * @param {string} destination - Destination path
 * @param {Object} options - Export options (including format)
 * @returns {Promise<string>} - Path to the output
 */
async function exportBook(book, destination, options = {}) {
  /* Use appropriate exporter based on options.format */
}

/**
 * Save a Book to disk in the internal format
 *
 * @param {Book} book - Book object
 * @param {string} path - Path to save to
 */
async function saveBook(book, path) {
  /* Save metadata and content to disk */
}

/**
 * Load a Book from disk
 *
 * @param {string} path - Path to load from
 * @returns {Promise<Book>} - A Book object
 */
async function loadBook(path) {
  /* Load metadata and content from disk */
}
```

## Module Dependencies

```
                         ┌─────────┐
                         │   CLI   │
                         └────┬────┘
                              │
                              ▼
┌─────────────┐      ┌────────────────┐      ┌─────────────┐
│  Importers  │─────►│  Book Format   │─────►│  Exporters  │
└─────────────┘      └────────┬───────┘      └─────────────┘
                              │
                              ▼
                     ┌────────────────┐
                     │   Processors   │
                     │   (Validate,   │
                     │    Clean,      │
                     │    Split)      │
                     └────────────────┘
                              │
                              ▼
                     ┌────────────────┐
                     │   Utilities    │
                     │   (File I/O,   │
                     │    Parsing)    │
                     └────────────────┘
```

## Key Components

### Book Format

The `Book` format is the central data structure that represents a book:

```javascript
/**
 * Book format - the core data structure
 */
const book = {
  // Core metadata
  metadata: {
    title: 'Book Title',
    author: 'Author Name',
    description: 'Book description',
    language: 'en'
    // Additional metadata fields
  },

  // Content items (chapters, sections, etc.)
  contents: [
    {
      id: 'chapter-1',
      file: 'chapter1.md',
      title: 'Chapter 1',
      order: 1,
      type: 'md',
      content: '# Chapter 1\n\nContent goes here...'
    }
    // More content items
  ],

  // Assets (images, etc.)
  assets: [
    {
      id: 'image-1',
      file: 'assets/image1.png',
      type: 'image/png'
    }
    // More assets
  ]
}
```

### Format Modules

Each format module handles conversion to and from our Book format:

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

### Processors

Processors transform the Book format in various ways:

```javascript
/**
 * Validate a book
 *
 * @param {Book} book - Book to validate
 * @param {Object} options - Validation options
 * @returns {Object} Validation results
 */
function validateBook(book, options = {}) {
  const results = {
    isValid: true,
    issues: [],
    warnings: []
  }

  // Validate metadata
  if (!book.metadata?.title) {
    results.isValid = false
    results.issues.push({
      type: 'metadata',
      severity: 'error',
      message: 'Book title is missing'
    })
  }

  // Validate content
  if (!book.contents?.length) {
    results.isValid = false
    results.issues.push({
      type: 'content',
      severity: 'error',
      message: 'Book has no content'
    })
  }

  return results
}

/**
 * Clean a book's content
 *
 * @param {Book} book - Book to clean
 * @param {Object} options - Cleaning options
 * @returns {Book} Cleaned book
 */
function cleanBook(book, options = {}) {
  // Create a deep copy to avoid mutations
  const cleanedBook = JSON.parse(JSON.stringify(book))

  // Clean content
  cleanedBook.contents = cleanedBook.contents.map((content) => {
    // Perform cleaning operations
    return content
  })

  return cleanedBook
}
```

## Library vs CLI Usage

The codebase is designed to be used both as a library and as a CLI tool:

### Library Usage

```javascript
import { importBook, exportBook, validateBook, saveBook, loadBook } from 'booksmith'

// Import from EPUB to Book format
const book = await importBook('path/to/book.epub')

// Save Book format to disk
await saveBook(book, 'book-directory')

// Validate a book
const validationResults = validateBook(book)
console.log(validationResults)

// Load a book from disk
const loadedBook = await loadBook('book-directory')

// Export Book to EPUB
await exportBook(loadedBook, 'path/to/book.epub', { format: 'epub' })
```

### CLI Usage

```bash
# Import from EPUB to Book format
booksmith import --source path/to/book.epub --output book-directory

# Export Book format to EPUB
booksmith export --source book-directory --format epub --output path/to/book.epub

# Validate a Book
booksmith validate --source book-directory

# Clean a Book
booksmith clean --source book-directory --output cleaned-book
```

## Extension Points

The architecture is designed with several extension points:

1. **New Importers**: Add support for new input formats by creating new importers
2. **New Exporters**: Add support for new output formats by creating new exporters
3. **Book Processors**: Create new processors that transform the Book format
4. **Enhancement Modules**: Add specialized content enhancement capabilities

The functional design with well-defined interfaces makes extending the system straightforward:

```javascript
// Add a new importer
registerImporter('docx', new DocxImporter())

// Add a new exporter
registerExporter('pdf', new PDFExporter())

// Add a new processor
function enrichBookWithAI(book) {
  // Process book with AI enhancements
  return enhancedBook
}

// Use the new processor
const enrichedBook = enrichBookWithAI(book)
```
