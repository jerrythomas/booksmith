# EPUB TOC-Based Import Design

## Overview

This document outlines the design for enhancing EPUB import to properly handle nested TOC structures and create a hierarchical file organization that mirrors the book's structure.

## Objectives

1. Extract hierarchical TOC from EPUB files (both EPUB2 and EPUB3 formats)
2. Map TOC entries to their corresponding content
3. Generate a folder structure that reflects the document's organization
4. Process content with proper front matter and metadata
5. Handle both chapter files and their corresponding subsection folders

## File Structure

```
src/
  formats/
    epub/
      index.js            - Main entry point for EPUB format
      importer.js         - Core import functionality
      navigation.js       - TOC parsing and navigation handling
      content-mapper.js   - Maps TOC to content files
      structure-gen.js    - Generates folder/file structure
      html-processor.js   - Processes HTML content to Markdown
```

## Core Components

### 1. Navigation Parser

**Purpose**: Extract hierarchical TOC from EPUB navigation files

**Location**: `src/formats/epub/navigation.js`

**Key Functions**:

- `findNavigationFile(files, manifest, opfDir)`
  - Locates navigation document in EPUB package
  - Supports both EPUB3 (nav.xhtml) and EPUB2 (toc.ncx)
  - Returns path and type of navigation file

- `parseNavigationDocument(content, format)`
  - Dispatches to appropriate parser based on format
  - Returns unified TOC structure regardless of source format

- `parseNavHtml(content)`
  - Parses EPUB3 Navigation Document (nav.xhtml)
  - Extracts TOC from `<nav epub:type="toc">` elements
  - Builds hierarchical structure from nested lists

- `parseNcx(content)`
  - Parses EPUB2 NCX Document (toc.ncx)
  - Extracts navPoints from navMap
  - Builds hierarchical structure

### 2. Content Mapper

**Purpose**: Associate TOC entries with content files

**Location**: `src/formats/epub/content-mapper.js`

**Key Functions**:

- `mapTocToContent(toc, contents, files, basePath)`
  - Maps each TOC entry to corresponding content file
  - Resolves fragment identifiers within content
  - Returns array of mapped content objects

- `resolveContentPath(href, basePath, files)`
  - Resolves relative paths in href attributes
  - Finds corresponding file in EPUB contents

- `extractContentFragment(htmlContent, fragmentId)`
  - Extracts specific section from HTML based on fragment ID
  - Returns entire content if no fragment specified

### 3. Structure Generator

**Purpose**: Create hierarchical file/folder structure based on TOC

**Location**: `src/formats/epub/structure-gen.js`

**Key Functions**:

- `generateStructure(mappedContent, options)`
  - Creates folder structure mirroring TOC hierarchy
  - Applies consistent numbering and naming
  - Returns structured files and folders array

- `createFileEntry(content, index, level, parentPath)`
  - Creates file entry with appropriate path and metadata
  - Handles both content files and directories

- `generateFileName(title, index)`
  - Generates consistent file names with prefixed numbers
  - Creates slugified names from titles

### 4. HTML Processor

**Purpose**: Convert HTML content to Markdown with front matter

**Location**: `src/formats/epub/html-processor.js`

**Key Functions**:

- `processContent(content, metadata)`
  - Converts HTML to Markdown
  - Handles images and links
  - Returns processed content

- `addFrontMatter(content, metadata)`
  - Creates YAML front matter with metadata
  - Adds to beginning of Markdown content

- `fixInternalLinks(content, linkMap)`
  - Updates internal links to reflect new file structure
  - Creates relative paths between content files

### 5. Main Importer

**Purpose**: Orchestrate the import process

**Location**: `src/formats/epub/importer.js`

**Key Functions**:

- `importWithToc(epub, options)`
  - Main function for TOC-based import
  - Coordinates parsing, mapping, and structure generation
  - Returns Book object with hierarchical structure

- `fallbackImport(epub, options)`
  - Fallback function when TOC is unavailable
  - Creates flat structure based on spine order

## Data Structures

### TOC Entry

```javascript
{
  title: String,        // Section title
  href: String,         // Link to content
  level: Number,        // Nesting level (1-based)
  index: Number,        // Position within parent
  children: Array       // Child entries
}
```

### Mapped Content

```javascript
{
  tocEntry: Object,     // Original TOC entry
  content: String,      // HTML content
  path: String,         // Path in EPUB
  level: Number,        // Nesting level
  index: Number,        // Position
  parentPath: String    // Parent directory path
}
```

### File Entry

```javascript
{
  path: String,         // Output path
  content: String,      // Markdown content
  metadata: Object,     // Front matter metadata
  isDirectory: Boolean  // Whether it's a directory
}
```

## Process Flow

1. Extract EPUB content
2. Find and parse navigation document
3. Map TOC entries to content files
4. Generate hierarchical structure
5. Process HTML content to Markdown
6. Add front matter to Markdown files
7. Return Book object with structured content

## Configuration Options

- `useToc`: Enable/disable TOC-based import (default: true)
- `createFolderStructure`: Create nested folders (default: true)
- `includeIndex`: Create index files for folders (default: true)
- `keepFragments`: Preserve fragment identifiers (default: true)
- `tocLevelLimit`: Maximum TOC depth to process (default: unlimited)

## Special Cases

- **Missing TOC**: Fall back to spine-based import
- **Incomplete TOC**: Place non-referenced content in separate section
- **Complex TOC**: Support unlimited nesting depth
- **Empty sections**: Handle sections without content gracefully