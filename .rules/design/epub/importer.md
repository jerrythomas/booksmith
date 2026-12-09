# EPUB Importer Module Design

## Overview

The EPUB Importer module serves as the main entry point for importing EPUB files into Booksmith's structured markdown format. It orchestrates the entire import process, delegates to specialized modules, and builds the final Book object.

## Module Purpose

This module is responsible for:

1. Coordinating the EPUB import process
2. Extracting and parsing the EPUB package
3. Delegating to specialized modules (navigation, content mapping, structure generation)
4. Building the final Book object with structured content
5. Providing fallback mechanisms for different EPUB formats and structures

## Functions

### `importEpub(source, options = {})`

**Purpose**: Main entry point for EPUB import

**Parameters**:
- `source`: Path or buffer containing EPUB file
- `options`: Import configuration options

**Returns**: Promise resolving to Book object

**Process**:
1. Extract EPUB contents
2. Parse OPF file to get metadata and manifest
3. Determine if TOC-based import should be used
4. Delegate to appropriate import method (TOC-based or spine-based)
5. Process assets and resources
6. Return complete Book object

### `importWithToc(epub, options = {})`

**Purpose**: Import EPUB using TOC structure for organization

**Parameters**:
- `epub`: Extracted EPUB contents
- `options`: Import options

**Returns**: Book object with hierarchical structure

**Process**:
1. Find navigation file (nav.xhtml or toc.ncx)
2. Parse navigation structure
3. Map TOC entries to content files
4. Generate hierarchical structure
5. Process HTML content to Markdown
6. Build Book object with structure
7. Return completed Book

### `fallbackImport(epub, options = {})`

**Purpose**: Import EPUB using spine for flat organization

**Parameters**:
- `epub`: Extracted EPUB contents
- `options`: Import options

**Returns**: Book object with flat structure

**Process**:
1. Extract content files following spine order
2. Create flat file structure
3. Process HTML content to Markdown
4. Build Book object with basic structure
5. Return completed Book

### `extractEpubPackage(source)`

**Purpose**: Extract EPUB contents and parse package

**Parameters**:
- `source`: Path or buffer containing EPUB file

**Returns**: Extracted EPUB package information

**Process**:
1. Unzip EPUB file
2. Locate and parse OPF file
3. Extract metadata, manifest, and spine
4. Return structured package information

### `processAssets(epub, mappedContent, options = {})`

**Purpose**: Process and extract assets from EPUB

**Parameters**:
- `epub`: Extracted EPUB contents
- `mappedContent`: Mapped content files
- `options`: Processing options

**Returns**: Processed assets information

**Process**:
1. Extract images and other assets referenced in content
2. Convert to appropriate formats if needed
3. Organize in assets directory structure
4. Return asset mapping information

### `buildBook(mappedContent, structure, assets, metadata, options = {})`

**Purpose**: Build final Book object from processed components

**Parameters**:
- `mappedContent`: Content mapped from TOC
- `structure`: Generated file structure
- `assets`: Processed assets
- `metadata`: Book metadata
- `options`: Build options

**Returns**: Complete Book object

**Process**:
1. Create Book object with metadata
2. Add structured contents based on file structure
3. Add processed assets
4. Add additional metadata and configuration
5. Return completed Book object

## Data Flow

The import process follows this sequence:

1. **Extract EPUB**: Unzip and parse EPUB package
2. **Parse Navigation**: Find and parse navigation file
3. **Map Content**: Connect TOC entries to content files
4. **Generate Structure**: Create hierarchical file organization
5. **Process Content**: Convert HTML to Markdown with front matter
6. **Handle Assets**: Extract and organize referenced assets
7. **Build Book**: Create final Book object with all components

## Integration with Other Modules

- **Navigation Module**: Provides TOC structure
- **Content Mapper**: Maps TOC to actual content
- **Structure Generator**: Creates file/folder structure
- **HTML Processor**: Converts content to Markdown
- **Asset Processor**: Handles images and other resources

## Configuration Options

```javascript
{
  useToc: Boolean,              // Use TOC for structure (default: true)
  createFolderStructure: Boolean, // Create nested folders (default: true)
  includeIndex: Boolean,        // Create index files (default: true)
  keepFragments: Boolean,       // Preserve fragments (default: true)
  tocLevelLimit: Number,        // Max TOC depth (default: unlimited)
  flattenBelow: Number,         // Level to flatten below (default: 0/none)
  extractImages: Boolean,       // Extract images (default: true)
  convertHtml: Boolean,         // Convert HTML to Markdown (default: true)
  preserveFormatting: Boolean,  // Keep original formatting (default: true)
  addFrontMatter: Boolean       // Add front matter (default: true)
}
```

## Error Handling

- Handle corrupted EPUB files gracefully
- Provide fallback for missing navigation
- Report detailed error information
- Continue with partial import when possible
- Support recovery options for problematic files

## Fallback Strategy

1. First attempt TOC-based import with full hierarchy
2. If TOC unavailable, use spine-based flat import
3. If spine unavailable, attempt content directory scan
4. If content extraction fails, provide detailed error

## Testing Strategy

1. Test with both EPUB2 and EPUB3 formats
2. Verify handling of various TOC structures
3. Test with missing or malformed navigation
4. Verify asset extraction and processing
5. Test integration with other modules
6. Validate final Book structure against expectations

## Performance Considerations

- Stream large files when possible
- Process content incrementally
- Optimize asset handling for large books
- Use worker threads for CPU-intensive operations
- Provide progress reporting for long operations

## Extension Points

- Support for additional navigation formats
- Custom content processors
- Specialized metadata extractors
- Content enhancement plugins
- Custom structure generators