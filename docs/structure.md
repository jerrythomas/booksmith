# Booksmith Code Structure

## Overview

The Booksmith project is organized using a modular, adapter-based architecture with a fluent API design. This document outlines the proposed code structure and organization to support the project's requirements, focusing on EPUB and Gitbook as primary output formats.

## Directory Structure

```
booksmith/
├── src/
│   ├── adapters/             # Format-specific adapters
│   │   ├── input/            # Input format adapters
│   │   │   ├── epub/         # EPUB input adapter
│   │   │   ├── pdf/          # PDF input adapter
│   │   │   ├── docx/         # DOCX input adapter
│   │   │   └── markdown/     # Markdown input adapter
│   │   │
│   │   └── output/           # Output format adapters
│   │       ├── epub/         # EPUB output adapter
│   │       └── gitbook/      # Gitbook output adapter
│   │
│   ├── core/                 # Core functionality
│   │   ├── book.js           # Book class implementation
│   │   ├── metadata.js       # Metadata handling
│   │   ├── content.js        # Content management
│   │   └── assets.js         # Asset management
│   │
│   ├── utils/                # Utility functions
│   │   ├── file.js           # File operations
│   │   ├── parser.js         # Parsing utilities
│   │   ├── converter.js      # Format conversion utilities
│   │   └── validators.js     # Validation utilities
│   │
│   ├── cli/                  # CLI commands
│   │   ├── index.js          # CLI entry point
│   │   ├── init.js           # Initialize command
│   │   ├── compile.js        # Compile command
│   │   ├── import.js         # Import command
│   │   ├── serve.js          # Serve command
│   │   └── clean.js          # Clean command
│   │
│   ├── processors/           # Content processing pipelines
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
    │   ├── adapters/         # Tests for adapters
    │   ├── core/             # Tests for core functionality
    │   └── utils/            # Tests for utilities
    │
    └── integration/          # Integration tests
        ├── cli/              # Tests for CLI commands
        └── workflows/        # Tests for end-to-end workflows
```

## Fluent API Design

The Booksmith API uses a fluent interface pattern to enable method chaining:

```javascript
// Example API usage
book()
  .from('path/to/source.epub')
  .extract({ splitByChapter: true })
  .to('path/to/output');

// Bundle example
book()
  .from('path/to/markdown')
  .bundle({ format: 'epub', toc: true })
  .to('path/to/output.epub');
```

### Core Book Function

The main entry point of the API is the `book()` function which returns a chainable Book object:

```javascript
/**
 * Creates a new Book instance with a fluent API
 * 
 * @returns {BookAPI} - A chainable Book API object
 */
function book() {
  const bookInstance = new Book();
  
  return {
    // Source methods
    from: (source) => { /* Load from source */ return this; },
    
    // Action methods
    bundle: (options) => { /* Bundle to output format */ return this; },
    extract: (options) => { /* Extract to markdown */ return this; },
    split: (options) => { /* Split content */ return this; },
    clean: (options) => { /* Clean content */ return this; },
    fix: (options) => { /* Fix issues */ return this; },
    
    // Output method
    to: (destination) => { /* Save to destination */ }
  };
}
```

## Module Dependencies

```
                             ┌─────────┐
                             │   CLI   │
                             └────┬────┘
                                  │
                                  ▼
┌─────────────────┐      ┌────────────────┐      ┌─────────────┐
│ Input Adapters  │◄─────┤  Book API      ├─────►│  Output     │
└─────┬───────────┘      └────────┬───────┘      │  Adapters   │
      │                           │              └─────────────┘
      │                           │
      │                           ▼
┌─────▼───────────┐      ┌────────────────┐
│ Parser Utilities│      │ Core Managers  │
└─────────────────┘      │ (Metadata,     │
                         │  Content,      │
                         │  Assets)       │
                         └────────┬───────┘
                                  │
                                  ▼
                         ┌────────────────┐
                         │   Processors   │
                         │   (Cleanup,    │
                         │   Enhancement) │
                         └────────────────┘
```

## Key Components

### Book Class

The `Book` class is the internal data structure that represents a book:

```javascript
class Book {
  constructor(options = {}) {
    this.metadata = options.metadata || {};
    this.contents = options.contents || [];
    this.assets = options.assets || [];
    this.config = options.config || {};
    this.id = options.id || generateId();
  }
  
  // Core methods for manipulating the book
  addContent(content) { /* ... */ }
  removeContent(id) { /* ... */ }
  setMetadata(key, value) { /* ... */ }
  addAsset(asset) { /* ... */ }
  organize() { /* ... */ }
}
```

### BookAPI Wrapper

The `BookAPI` is a wrapper around the Book class that provides the fluent interface:

```javascript
class BookAPI {
  constructor() {
    this._book = new Book();
    this._source = null;
    this._destination = null;
    this._actions = [];
  }

  // Source loaders
  from(source) {
    this._source = source;
    this._actions.push({ type: 'load', source });
    return this;
  }
  
  // Actions
  bundle(options = {}) {
    this._actions.push({ type: 'bundle', options });
    return this;
  }
  
  extract(options = {}) {
    this._actions.push({ type: 'extract', options });
    return this;
  }
  
  // Additional actions (split, clean, fix, etc.)
  // ...
  
  // Output destination
  to(destination) {
    this._destination = destination;
    // Execute all actions in the chain
    return this._execute();
  }
  
  // Private method to execute the action chain
  async _execute() {
    try {
      // Process all actions in sequence
      // ...
      return result;
    } catch (error) {
      throw new Error(`BookAPI error: ${error.message}`);
    }
  }
}
```

### Format Adapters

#### Input Adapters

Input adapters convert source formats to the Book object:

```javascript
class InputAdapter {
  // Convert source format to Book object
  async load(source, options) { /* ... */ }
}

class EpubInputAdapter extends InputAdapter {
  async load(source, options) {
    // EPUB-specific implementation
  }
}
```

#### Output Adapters

Output adapters convert the Book object to target formats:

```javascript
class OutputAdapter {
  // Convert Book object to target format
  async save(book, destination, options) { /* ... */ }
}

class EpubOutputAdapter extends OutputAdapter {
  async save(book, destination, options) {
    // EPUB-specific implementation
  }
}

class GitbookOutputAdapter extends OutputAdapter {
  async save(book, destination, options) {
    // Gitbook-specific implementation
  }
}
```

## Library vs CLI Usage

The codebase is designed to be used both as a library and as a CLI tool:

### Library Usage

```javascript
import { book } from 'booksmith';

// Extract from EPUB to Markdown
await book()
  .from('path/to/book.epub')
  .extract()
  .to('path/to/markdown');

// Bundle Markdown to EPUB
await book()
  .from('path/to/markdown')
  .bundle({ format: 'epub' })
  .to('path/to/book.epub');
```

### CLI Usage

```bash
# Import from EPUB to Markdown
booksmith import path/to/book.epub --out path/to/markdown

# Compile Markdown to EPUB
booksmith compile path/to/markdown --format epub --out path/to/book.epub
```

## Extension Points

The architecture is designed with several extension points:

1. **New Format Adapters**: Add new input/output formats by implementing adapter interfaces
2. **Content Processors**: Create custom processing pipelines
3. **Enhancement Modules**: Add specialized content enhancement modules

Each extension point follows a plugin-like architecture that allows for modular development and easy integration.