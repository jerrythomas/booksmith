# EPUB Navigation Module Design

## Overview

The navigation module is responsible for extracting and parsing navigation structures from EPUB files. It handles both EPUB3 (nav.xhtml) and EPUB2 (toc.ncx) formats to produce a standardized hierarchical TOC representation.

## Module Purpose

This module serves as the foundation for TOC-based import by:

1. Finding navigation files within EPUB packages
2. Parsing different navigation formats into a unified structure
3. Building a hierarchical TOC that preserves the document organization
4. Supporting both modern EPUB3 and legacy EPUB2 formats

## Functions

### `findNavigationFile(files, manifest, opfDir)`

**Purpose**: Locate the navigation document within an EPUB package

**Parameters**:
- `files`: Array of files in the EPUB
- `manifest`: OPF manifest items
- `opfDir`: Directory containing the OPF file

**Returns**: 
```javascript
{
  path: String,    // Path to navigation file
  format: String   // 'nav' for EPUB3, 'ncx' for EPUB2
}
```

**Process**:
1. First look for EPUB3 nav document in manifest:
   - Find item with `properties="nav"` attribute
   - Add file to result with `format: 'nav'`

2. If not found, look for toc.ncx reference:
   - Check manifest for item with media-type `application/x-dtbncx+xml`
   - Check spine for `toc` attribute reference
   - Add file to result with `format: 'ncx'`

3. If still not found, search files:
   - Check for filenames ending in `nav.xhtml` or `nav.html`
   - Check for filenames ending in `toc.ncx`
   - Add file to result with appropriate format

4. If no navigation found, return null

### `parseNavigationDocument(content, format, options = {})`

**Purpose**: Parse navigation document and extract TOC structure

**Parameters**:
- `content`: String content of navigation file
- `format`: String format ('nav' or 'ncx')
- `options`: Optional parsing options

**Returns**: Hierarchical TOC structure

**Process**:
1. Dispatch to appropriate parser based on format
2. Return standardized TOC structure

### `parseNavHtml(content, options = {})`

**Purpose**: Parse EPUB3 Navigation Document (nav.xhtml)

**Parameters**:
- `content`: HTML content of nav document
- `options`: Optional parsing options

**Returns**: Hierarchical TOC structure

**Process**:
1. Parse HTML content using a DOM parser
2. Find `<nav epub:type="toc">` element
3. Process `<ol>` lists to extract hierarchy
4. For each `<li>` element:
   - Extract link text as title
   - Extract href attribute as link
   - Process nested `<ol>` elements as children
   - Assign level based on nesting depth
5. Return structured TOC

### `parseNcx(content, options = {})`

**Purpose**: Parse EPUB2 NCX Document (toc.ncx)

**Parameters**:
- `content`: XML content of NCX document
- `options`: Optional parsing options

**Returns**: Hierarchical TOC structure

**Process**:
1. Parse XML content
2. Find `<navMap>` element
3. Process `<navPoint>` elements recursively
4. For each navPoint:
   - Extract `<text>` content as title
   - Extract `<content>` src attribute as link
   - Process child navPoints recursively
   - Set playOrder or assign sequential index
   - Assign level based on nesting depth
5. Return structured TOC

### `processNavList(listElement, level = 1, parent = null)`

**Purpose**: Process HTML list elements recursively to build hierarchy

**Parameters**:
- `listElement`: DOM element representing list
- `level`: Current nesting level
- `parent`: Parent node in TOC

**Returns**: Array of TOC entries

**Process**:
1. For each list item:
   - Extract link and text
   - Create TOC entry
   - Process any nested lists with incremented level
   - Add children to parent
2. Return TOC entries

### `processNavPoints(navPoints, level = 1, parent = null)`

**Purpose**: Process NCX navPoints recursively to build hierarchy

**Parameters**:
- `navPoints`: Array of navPoint elements
- `level`: Current nesting level
- `parent`: Parent node in TOC

**Returns**: Array of TOC entries

**Process**:
1. For each navPoint:
   - Extract label text and content src
   - Create TOC entry
   - Process child navPoints with incremented level
   - Add children to parent
2. Return TOC entries

### `normalizeTocEntry(entry)`

**Purpose**: Normalize TOC entries from different formats

**Parameters**:
- `entry`: Raw TOC entry from parser

**Returns**: Standardized TOC entry

**Process**:
1. Ensure consistent property names
2. Normalize href paths
3. Add standard properties (level, index)
4. Return normalized entry

## Output Structure

The navigation module produces a standardized TOC structure:

```javascript
{
  entries: [
    {
      title: String,            // Section title
      href: String,             // Link to content
      level: Number,            // Nesting level (1-based)
      index: Number,            // Position within parent
      children: Array           // Child entries with same structure
    },
    // Additional top-level entries
  ]
}
```

## Error Handling

- Handle malformed navigation documents gracefully
- Provide useful error messages for debugging
- Fall back to simpler parsing when advanced features fail
- Return empty TOC rather than throwing errors in most cases

## Integration Points

- Called early in EPUB import process
- Provides TOC structure to content mapper
- Enables hierarchical folder creation
- Feeds into structure generator

## Dependencies

- DOM parser for HTML content (jsdom, cheerio, or similar)
- XML parser for NCX content
- Path utilities for resolving relative links

## Testing Strategy

1. Unit test each parser with sample documents
2. Test detection of navigation files with various EPUB structures
3. Test handling of malformed documents
4. Test both EPUB2 and EPUB3 formats
5. Verify correct hierarchical structure is produced