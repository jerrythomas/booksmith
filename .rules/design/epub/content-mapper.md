# EPUB Content Mapper Module Design

## Overview

The Content Mapper module bridges the gap between TOC entries and actual content files. It locates and extracts the relevant content for each TOC entry, handling fragment identifiers and resolving relative paths.

## Module Purpose

This module serves to:

1. Connect TOC entries to their corresponding content files
2. Handle fragment identifiers to extract specific sections
3. Resolve relative paths within EPUB packages
4. Prepare content for further processing and transformation

## Functions

### `mapTocToContent(toc, contents, files, basePath)`

**Purpose**: Associate TOC entries with their content files

**Parameters**:
- `toc`: Parsed TOC structure
- `contents`: Dictionary of EPUB content files
- `files`: Array of file entries in the EPUB
- `basePath`: Base path for resolving relative references

**Returns**: Array of mapped content objects

**Process**:
1. Process TOC entries recursively (including children)
2. For each entry:
   - Resolve content path from href
   - Extract content from referenced file
   - Create mapped content object with metadata
   - Process any children with appropriate nesting
3. Return array of mapped content objects

### `resolveContentPath(href, basePath, files)`

**Purpose**: Resolve relative path in href to absolute path

**Parameters**:
- `href`: Link from TOC entry
- `basePath`: Base path for resolving relative references
- `files`: Array of file entries in the EPUB

**Returns**: 
```javascript
{
  path: String,       // Absolute path to content file
  fragment: String    // Fragment identifier (if any)
}
```

**Process**:
1. Split href into path and fragment parts
2. Resolve relative path against base path
3. Find matching file in EPUB contents
4. Return path and fragment information

### `extractContentFragment(htmlContent, fragmentId, options = {})`

**Purpose**: Extract specific section from HTML based on fragment ID

**Parameters**:
- `htmlContent`: Full HTML content of the file
- `fragmentId`: ID of specific section to extract
- `options`: Extraction options

**Returns**: 
```javascript
{
  content: String,    // Extracted HTML content
  title: String,      // Section title (if available)
  complete: Boolean   // Whether complete file or fragment
}
```

**Process**:
1. If no fragmentId, return full content
2. Parse HTML using DOM parser
3. Find element with matching ID
4. Extract element and its contents
5. Determine section title from element or nearest heading
6. Return extracted content with metadata

### `flattenTocWithContent(toc, contentMap, options = {})`

**Purpose**: Create flat array of TOC entries with content

**Parameters**:
- `toc`: Hierarchical TOC structure
- `contentMap`: Dictionary mapping href to content
- `options`: Processing options

**Returns**: Flat array of TOC entries with content and level information

**Process**:
1. Initialize empty result array
2. Process each TOC entry recursively
3. For each entry:
   - Add entry with level information to result
   - Process children with incremented level
4. Return flat array

### `generateContentMap(mappedContent)`

**Purpose**: Create lookup dictionary for content by href

**Parameters**:
- `mappedContent`: Array of mapped content objects

**Returns**: Dictionary mapping href to content

**Process**:
1. Initialize empty map
2. For each content object:
   - Use href as key
   - Store content as value
3. Return completed map

### `processContentMetadata(tocEntry, content)`

**Purpose**: Generate metadata for content based on TOC and content

**Parameters**:
- `tocEntry`: TOC entry associated with content
- `content`: Extracted content information

**Returns**: Metadata object for content

**Process**:
1. Extract title from TOC entry or content
2. Determine section number/level from TOC structure
3. Create metadata object with appropriate properties
4. Return metadata object

## Data Structures

### Mapped Content Object

```javascript
{
  tocEntry: {
    title: String,      // Section title from TOC
    href: String,       // Original href from TOC
    level: Number,      // Nesting level
    index: Number       // Position within level
  },
  content: String,      // HTML content
  path: String,         // Path to content file
  fragment: String,     // Fragment identifier (if any)
  metadata: {
    title: String,      // Section title
    level: Number,      // TOC level
    index: Number,      // Position
    section: String     // Section number (e.g., "1.2.3")
  }
}
```

## Error Handling

- Handle missing content files gracefully
- Provide fallback for non-existent fragments
- Report but don't fail on unresolvable references
- Create placeholder content for missing sections

## Integration Points

- Receives TOC structure from navigation parser
- Provides mapped content to structure generator
- Works with HTML processor to prepare content
- Feeds into content transformation pipeline

## Dependencies

- DOM parser for HTML content extraction
- Path utilities for resolving references
- TOC structure from navigation parser
- EPUB content files from package extractor

## Testing Strategy

1. Test path resolution with various relative paths
2. Test fragment extraction with different HTML structures
3. Test mapping with complex TOC hierarchies
4. Verify proper handling of missing content or fragments
5. Ensure metadata is correctly generated for all content types

## Edge Cases

- Handle circular references in TOC
- Process content with multiple fragment references
- Manage content referenced by multiple TOC entries
- Support content outside the TOC hierarchy