# EPUB Structure Generator Design

## Overview

The Structure Generator module creates a hierarchical file/folder structure from mapped TOC content that mirrors the book's organization. It applies consistent naming conventions and preserves the relationships between chapters and their subsections.

## Module Purpose

This module is responsible for:

1. Converting mapped TOC content into a hierarchical file structure
2. Generating appropriate file and folder names with numbering
3. Creating parent-child relationships between content files
4. Building a structure that can be easily written to disk

## Functions

### `generateStructure(mappedContent, options = {})`

**Purpose**: Create a hierarchical file structure from mapped content

**Parameters**:
- `mappedContent`: Array of mapped content objects
- `options`: Configuration options for structure generation

**Returns**: Array of file entries with path information

**Process**:
1. Group content by level and parent-child relationships
2. Sort content within each level
3. Generate file paths with appropriate numbering
4. Create folder entries for sections with children
5. Return complete file structure

### `createFileEntry(content, index, level, parentPath)`

**Purpose**: Create a file entry with metadata and path information

**Parameters**:
- `content`: Mapped content object
- `index`: Numeric index for the file
- `level`: Nesting level
- `parentPath`: Path to parent directory

**Returns**: File entry object

**Process**:
1. Generate file name with numeric prefix
2. Combine with parent path
3. Add metadata from content
4. Return structured file entry

### `generateFileName(title, index)`

**Purpose**: Generate consistent file name from title

**Parameters**:
- `title`: Content title
- `index`: Numeric index for ordering

**Returns**: String file name

**Process**:
1. Convert title to slug (lowercase, hyphens)
2. Add numeric prefix
3. Return formatted file name

### `slugify(title)`

**Purpose**: Convert title to URL-safe slug

**Parameters**:
- `title`: Content title

**Returns**: String slug

**Process**:
1. Convert to lowercase
2. Replace spaces with hyphens
3. Remove special characters
4. Ensure valid file name

### `generateChapterFolders(structuredContent, options)`

**Purpose**: Create folder entries for chapters with subsections

**Parameters**:
- `structuredContent`: Content organized by level
- `options`: Generation options

**Returns**: Array of folder entries

**Process**:
1. For each chapter with children:
   - Create folder entry with same name as chapter file
   - Place child entries inside folder
   - Update paths to reflect folder structure
2. Return updated structure

### `assignSectionNumbers(structuredContent)`

**Purpose**: Assign hierarchical section numbers to content

**Parameters**:
- `structuredContent`: Structured content entries

**Returns**: Content with section numbers added

**Process**:
1. Initialize section numbering
2. Walk through hierarchy recursively
3. Assign section numbers based on position and level
4. Return updated content

### `createIndexFiles(folders, options)`

**Purpose**: Create index files for folders when needed

**Parameters**:
- `folders`: Array of folder entries
- `options`: Generation options

**Returns**: Array of additional file entries for indexes

**Process**:
1. For each folder:
   - Create index file entry
   - Add appropriate metadata
   - Link to children
2. Return index file entries

## Data Structures

### File Entry

```javascript
{
  path: String,            // Relative path for file
  content: String,         // Content (will be processed to Markdown)
  metadata: {
    title: String,         // Section title
    level: Number,         // TOC level
    index: Number,         // Position
    section: String,       // Section number
    parent: String         // Parent section reference
  },
  isDirectory: Boolean     // Whether this is a directory
}
```

### Structure Options

```javascript
{
  createFolderStructure: Boolean,   // Whether to create nested folders
  includeIndex: Boolean,            // Whether to create index files
  numberingFormat: String,          // Format for number prefixes
  tocLevelLimit: Number,            // Maximum TOC depth to process
  fileExtension: String,            // File extension for content files
  keepFragments: Boolean            // Keep fragment identifiers in links
}
```

## File Naming Conventions

1. **Numbered Prefixes**: All files begin with a numeric index (e.g., "01-", "02-")
2. **Slugified Titles**: Titles are converted to lowercase with hyphens
3. **Folder/File Pairing**: For chapters with subsections:
   - A chapter file `XX-chapter-name.md` contains the main content
   - A folder `XX-chapter-name/` contains all subsections
4. **Index Files**: Optional `index.md` files in folders that summarize contents

## Output Structure Example

```
my-book/
├── 01-introduction.md
├── 02-chapter-one.md         # Contains chapter content
├── 02-chapter-one/           # Folder for subsections
│   ├── 01-section-one.md
│   └── 02-section-two.md
├── 03-chapter-two.md
├── 03-chapter-two/
│   └── 01-section-one.md
└── assets/
    └── images/
```

## Error Handling

- Handle duplicate file names by adding unique identifiers
- Prevent path collisions between files and folders
- Provide sanitized file names for all content
- Handle extremely long titles gracefully

## Integration Points

- Receives mapped content from Content Mapper
- Works with HTML Processor to format content
- Provides structured files to main importer
- Interfaces with file system utilities for writing

## Dependencies

- Path utilities for creating and manipulating paths
- String utilities for slugification
- Content mapper for TOC to content mapping
- HTML processor for content transformation

## Testing Strategy

1. Test file name generation with various titles
2. Test structure generation with different TOC hierarchies
3. Verify correct handling of nested sections
4. Test index file generation
5. Ensure proper file/folder relationship is maintained

## Edge Cases

- Handle content with identical titles
- Process very deep hierarchies
- Manage content that fits multiple places in TOC
- Support custom numbering schemes