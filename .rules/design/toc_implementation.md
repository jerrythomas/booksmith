# TOC-Based Import Implementation

## Architecture

The TOC-based import system consists of these key components:

1. **Format-specific Navigation Parsers** - Extract TOC structure from different formats
2. **Content Mapper** - Map TOC entries to actual content
3. **Structure Generator** - Create hierarchical folder structure
4. **Content Processor** - Convert and enhance content with front matter

## Implementation by Format

### EPUB Implementation

#### 1. Navigation Document Parser

**EPUB Navigation Parsing**
- Parse EPUB3 Navigation Document (nav.xhtml)
  - Extract TOC structure from HTML navigation elements
  - Handle nested lists for hierarchy
- Parse EPUB2 NCX Document (toc.ncx)
  - Process navMap and navPoint elements
  - Preserve hierarchical structure

#### 2. Navigation File Locator

**Navigation File Detection**
- First try to find EPUB3 nav document in manifest
- Fall back to toc.ncx for EPUB2
- Search by file type and extension as last resort

#### 3. Content Mapping Process

**Content Mapping Process**
- Map TOC entries to content files using href references
- Extract relevant sections from content files
- Handle fragment identifiers (#section references)
- Associate content with appropriate TOC level

#### 4. Structure Generation

**Structure Generation**
- Create hierarchical structure based on TOC levels
- Generate appropriate file paths with numbering
- For each chapter with subsections:
  - Create a markdown file with chapter content (e.g., "02-chapter-one.md")
  - Create a folder with the same name for subsections (e.g., "02-chapter-one/")
- Handle parent-child relationships
- Create folder structure that mirrors document organization

### PDF Implementation (Future)

For PDF files, we'll need a different approach since PDFs don't have built-in navigation structures:

1. **Extract TOC** - Use a PDF library to extract bookmarks/outline
2. **Map to Content** - Map bookmarks to page ranges
3. **Extract Content** - Extract text content from each section
4. **Generate Structure** - Create folder structure based on bookmark hierarchy

### HTML Implementation

For HTML files or websites:

1. **Analyze Structure** - Find headings (H1-H6) to generate TOC
2. **Split Content** - Split content at heading boundaries
3. **Generate Structure** - Create folder structure based on heading hierarchy

## Shared Utilities

### TOC Utilities (src/utils/toc.js)

```javascript
**TOC Processing Utilities**
- Flatten hierarchical TOC into array with level information
- Generate file paths from TOC entries
- Create slugified names based on titles
- Add front matter to content based on TOC entry metadata
```

### Structure Utilities (src/utils/structure.js)

```javascript
**Folder Structure Generation**
- Create hierarchical folder structure from TOC
- Generate both content files and folders with the same name for chapters
- For each section, determine if it should be a standalone file or in a subfolder
- Generate nested directories based on section levels
- Handle parent-child relationships
- Create chapter files that match folder names to maintain organization
```

## Integration with Existing Code

The TOC-based import functionality integrates with the existing import system:

```javascript
**Integration with Import Process**
- During EPUB import:
  - Extract EPUB package
  - Parse OPF for content and metadata
  - If TOC-based import is enabled:
    - Find and parse navigation file
    - Map TOC to content files
    - Generate hierarchical structure
    - Return structured book
  - Fall back to flat import if needed
```

## Testing Strategy

1. **Unit Tests** - Test individual components (parsers, mappers, etc.)
2. **Integration Tests** - Test end-to-end import process with sample EPUBs
3. **Edge Case Tests** - Test handling of complex TOCs, missing nav files, etc.

## Extension Points

The system is designed to be extensible:

1. **New Format Support** - Add format-specific navigation parsers
2. **Custom Structure Generators** - Create custom folder structures
3. **Front Matter Enhancers** - Add additional metadata to front matter

## Configuration Options

The following options control TOC processing behavior:

```javascript
**Configuration Options**
- useToc: Enable TOC-based import
- createFolderStructure: Create nested folders
- includeIndex: Create index files for folders
- keepFragments: Preserve fragment identifiers
- tocLevelLimit: Maximum TOC depth to process
```