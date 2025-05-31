# Booksmith Code Structure

## Overview

The Booksmith project is organized using a modular, format-centric architecture with a functional API design. This document outlines the code structure and organization to support the project's requirements, focusing on conversion between formats with a standardized Book format as the intermediate representation.
The Booksmith project is organized using a modular, format-centric architecture with a functional API design. This document outlines the code structure and organization to support the project's requirements, focusing on conversion between formats with a standardized Book format as the intermediate representation.
The Booksmith project is organized using a modular, functional architecture with a consistent data flow pattern. This document outlines the code structure and organization to support the project's requirements, focusing on a clear transformation pipeline:

```
[word|pdf|epub] -> Book (internal format) -> [epub|gitbook]
```
The Booksmith project is organized using a functional approach with a central "Book" format as the core data structure. This document outlines the code structure and organization to support the project's requirements, focusing on EPUB and Gitbook as primary output formats.

## Directory Structure

```
booksmith/
├── src/
│   ├── importers/            # Format-specific importers
│   │   ├── epub/             # EPUB importer
│   │   ├── pdf/              # PDF importer
│   │   ├── docx/             # DOCX importer
│   │   └── markdown/         # Markdown importer
│   │
│   ├── exporters/            # Format-specific exporters
│   │   ├── epub/             # EPUB exporter
│   │   └── gitbook/          # Gitbook exporter
│   │
│   ├── core/                 # Core functionality
│   │   ├── book.js           # Book format definition and operations
│   │   ├── metadata.js       # Metadata handling utilities
│   │   ├── content.js        # Content management utilities
│   │   └── assets.js         # Asset management utilities
│   │
│   ├── utils/                # Utility functions
│   │   ├── file.js           # File operations
│   │   ├── parser.js         # Parsing utilities
│   │   └── validators.js     # Validation utilities
│   │
│   ├── cli/                  # CLI commands
│   │   ├── index.js          # CLI entry point
│   │   ├── init.js           # Initialize command
│   │   ├── export.js         # Export command
│   │   ├── import.js         # Import command
│   │   ├── serve.js          # Serve command
│   │   └── clean.js          # Clean command
│   │
│   ├── processors/           # Book processing functions
│   │   ├── cleanup.js        # Content cleanup
│   │   ├── structuring.js    # Content structuring
│   │   ├── vectorization.js  # Vector embedding support
│   │   └── enhancement.js    # Content enhancement
│   │
│   ├── types.js              # TypeScript-like type definitions
│   ├── constants.js          # Shared constants
│   ├── index.js              # Library entry point
│   └── cli.js                # CLI entry point (package.json "bin" target)
│
├── docs/                     # Documentation
│   ├── README.md             # Overview and goals
│   ├── requirements.md       # Detailed requirements
│   ├── structure.md          # Code structure (this file)
│   └── plan.md               # Implementation plan
│
└── tests/                    # Test files
    ├── unit/                 # Unit tests
    │   ├── importers/        # Tests for importers
    │   ├── exporters/        # Tests for exporters
    │   ├── core/             # Tests for core functionality
    │   └── utils/            # Tests for utilities
    │
    └── integration/          # Integration tests
        ├── cli/              # Tests for CLI commands
        └── workflows/        # Tests for end-to-end workflows
```

## Functional API Design

The Booksmith API uses a functional approach with the "Book" format as the central data structure:

```javascript
// Import from an existing format to Book format
const book = await importBook('path/to/source.epub');

// Save the Book format
await saveBook(book, 'book-directory');

// Load a Book from disk
const loadedBook = await loadBook('book-directory');

// Process the Book
const validatedBook = validateBook(book);
const cleanedBook = cleanBook(book);

// Export from Book to an output format
await exportBook(book, 'path/to/output.epub', { format: 'epub' });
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
    title: "Book Title",
    author: "Author Name",
    description: "Book description",
    language: "en",
    // Additional metadata fields
  },
  
  // Content items (chapters, sections, etc.)
  contents: [
    {
      id: "chapter-1",
      file: "chapter1.md",
      title: "Chapter 1",
      order: 1,
      type: "md",
      content: "# Chapter 1\n\nContent goes here..."
    },
    // More content items
  ],
  
  // Assets (images, etc.)
  assets: [
    {
      id: "image-1",
      file: "assets/image1.png",
      type: "image/png"
    },
    // More assets
  ]
};
```

### Importers

Importers convert from external formats to our Book format:

```javascript
/**
 * Base importer class
 */
class Importer {
  // Returns whether this importer can handle the given source
  canImport(source) { /* ... */ }
  
  // Imports from source to our internal book format
  async import(source, options = {}) { /* ... */ }
  
  // Validates the source without fully processing it
  async validate(source) { /* ... */ }
}

/**
 * EPUB Importer implementation
 */
class EPUBImporter extends Importer {
  // Specific implementation for EPUB format
  async import(source, options = {}) {
    // Load and extract EPUB content
    // Convert to Book format
    return book;
  }
}
```

### Exporters

Exporters convert from our Book format to external formats:

```javascript
/**
 * Base exporter class
 */
class Exporter {
  // Returns whether this exporter can handle the given format
  canExport(format) { /* ... */ }
  
  // Exports from our book format to the target format
  async export(book, destination, options = {}) { /* ... */ }
}

/**
 * EPUB Exporter implementation
 */
class EPUBExporter extends Exporter {
  // Specific implementation for EPUB format
  async export(book, destination, options = {}) {
    // Convert from Book format to EPUB
    // Write to destination
    return destinationPath;
  }
}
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
  };
  
  // Validate metadata
  if (!book.metadata?.title) {
    results.isValid = false;
    results.issues.push({
      type: 'metadata',
      severity: 'error',
      message: 'Book title is missing'
    });
  }
  
  // Validate content
  if (!book.contents?.length) {
    results.isValid = false;
    results.issues.push({
      type: 'content',
      severity: 'error',
      message: 'Book has no content'
    });
  }
  
  return results;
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
  const cleanedBook = JSON.parse(JSON.stringify(book));
  
  // Clean content
  cleanedBook.contents = cleanedBook.contents.map(content => {
    // Perform cleaning operations
    return content;
  });
  
  return cleanedBook;
}
```

## Library vs CLI Usage

The codebase is designed to be used both as a library and as a CLI tool:

### Library Usage

```javascript
import { importBook, exportBook, validateBook, saveBook, loadBook } from 'booksmith';

// Import from EPUB to Book format
const book = await importBook('path/to/book.epub');

// Save Book format to disk
await saveBook(book, 'book-directory');

// Validate a book
const validationResults = validateBook(book);
console.log(validationResults);

// Load a book from disk
const loadedBook = await loadBook('book-directory');

// Export Book to EPUB
await exportBook(loadedBook, 'path/to/book.epub', { format: 'epub' });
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
registerImporter('docx', new DocxImporter());

// Add a new exporter
registerExporter('pdf', new PDFExporter());

// Add a new processor
function enrichBookWithAI(book) {
  // Process book with AI enhancements
  return enhancedBook;
}

// Use the new processor
const enrichedBook = enrichBookWithAI(book);
```