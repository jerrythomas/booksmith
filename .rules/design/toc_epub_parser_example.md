# EPUB Navigation Parser - Approach

## Overview

This document outlines the approach for parsing navigation structures in EPUB files, focusing on extracting Table of Contents (TOC) information from both EPUB3 (nav.xhtml) and EPUB2 (toc.ncx) formats.

## Key Components

1. **Navigation File Detection**
   - Locate the navigation document in the EPUB package
   - Support both EPUB3 (nav.xhtml) and EPUB2 (toc.ncx) formats
   - Check manifest entries and file extensions

2. **EPUB3 Navigation Document Parsing**
   - Parse the HTML-based navigation document
   - Extract TOC from `<nav epub:type="toc">` element
   - Build hierarchical structure from nested lists

3. **EPUB2 NCX Document Parsing**
   - Parse the XML-based NCX document
   - Extract navPoints from the navMap
   - Convert to hierarchical TOC structure

4. **TOC Structure Generation**
   - Create unified TOC representation regardless of source format
   - Preserve hierarchical relationships
   - Track section levels and ordering

5. **Path Generation**
   - Convert TOC entries to file paths
   - Create folder hierarchy based on TOC nesting
   - Apply consistent naming patterns with numbering

## Data Structures

The navigation parser produces a TOC structure with these properties:

```
TOC Entry {
  title: String          // Section title
  href: String           // Link to content
  level: Number          // Nesting level (1-based)
  index: Number          // Position within parent
  children: TOC Entry[]  // Nested entries
}
```

## Process Flow

1. Extract and identify the EPUB package structure
2. Locate the navigation file (nav.xhtml or toc.ncx)
3. Parse the appropriate format to extract TOC
4. Convert to a unified hierarchical structure
5. Map TOC entries to content files
6. Generate file paths based on hierarchy

## Integration with Import Process

The navigation parser integrates with the import process by:

1. Running early in the import pipeline
2. Providing TOC structure to guide content organization
3. Enabling hierarchical folder creation
4. Supporting fallback to flat structure when needed