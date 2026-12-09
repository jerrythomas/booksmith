# EPUB HTML Processor Design

## Overview

The HTML Processor module is responsible for converting HTML content from EPUB files into Markdown format with appropriate front matter. It handles the transformation of content, preserves formatting, processes images and links, and adds metadata.

## Module Purpose

This module serves to:

1. Convert HTML content to well-formatted Markdown
2. Generate YAML front matter with metadata
3. Process and update internal links
4. Handle embedded assets like images
5. Maintain document structure during conversion

## Functions

### `processContent(htmlContent, metadata, options = {})`

**Purpose**: Convert HTML content to Markdown with front matter

**Parameters**:
- `htmlContent`: HTML content to process
- `metadata`: Content metadata for front matter
- `options`: Processing options

**Returns**: Markdown content with front matter

**Process**:
1. Clean and normalize HTML
2. Convert HTML to Markdown
3. Add front matter with metadata
4. Process and fix internal links
5. Handle embedded assets
6. Return processed Markdown content

### `addFrontMatter(content, metadata)`

**Purpose**: Add YAML front matter to Markdown content

**Parameters**:
- `content`: Markdown content
- `metadata`: Metadata to include in front matter

**Returns**: Content with added front matter

**Process**:
1. Convert metadata object to YAML format
2. Add YAML delimiters (---)
3. Prepend to content
4. Return combined content

### `convertHtmlToMarkdown(html, options = {})`

**Purpose**: Convert HTML content to Markdown

**Parameters**:
- `html`: HTML content
- `options`: Conversion options

**Returns**: Markdown content

**Process**:
1. Clean HTML (remove scripts, unnecessary attributes)
2. Convert heading elements
3. Process lists (ordered and unordered)
4. Handle inline formatting (bold, italic)
5. Process links
6. Convert tables
7. Handle images
8. Apply special processing for code blocks
9. Return Markdown content

### `processInternalLinks(content, linkMap, options = {})`

**Purpose**: Update internal links to reflect new file structure

**Parameters**:
- `content`: Markdown content with links
- `linkMap`: Mapping from original links to new paths
- `options`: Processing options

**Returns**: Content with updated links

**Process**:
1. Find all internal links in content
2. For each link:
   - Look up target in link map
   - Update to reflect new file structure
   - Handle fragment identifiers
3. Return content with updated links

### `processImages(content, imageMap, basePath, options = {})`

**Purpose**: Process image references and prepare for asset handling

**Parameters**:
- `content`: Markdown content with image references
- `imageMap`: Mapping from original images to new paths
- `basePath`: Base path for resolving relative references
- `options`: Processing options

**Returns**: Content with updated image references and list of images

**Process**:
1. Extract all image references
2. Resolve image paths
3. Map to asset directory structure
4. Update references in content
5. Return updated content and image list

### `extractHeadingStructure(html)`

**Purpose**: Extract heading structure from HTML content

**Parameters**:
- `html`: HTML content

**Returns**: Array of headings with level information

**Process**:
1. Parse HTML
2. Find all heading elements (h1-h6)
3. Extract text and level
4. Return structured array

### `sanitizeHtml(html, options = {})`

**Purpose**: Clean HTML before conversion to Markdown

**Parameters**:
- `html`: HTML content
- `options`: Sanitization options

**Returns**: Cleaned HTML

**Process**:
1. Remove scripts and styles
2. Clean up attributes
3. Normalize whitespace
4. Handle special cases (e.g., divs used as paragraphs)
5. Return sanitized HTML

### `enhanceMarkdown(markdown, options = {})`

**Purpose**: Enhance Markdown content with additional features

**Parameters**:
- `markdown`: Basic Markdown content
- `options`: Enhancement options

**Returns**: Enhanced Markdown content

**Process**:
1. Add section breaks if needed
2. Format code blocks properly
3. Ensure proper spacing
4. Handle special formatting requirements
5. Return enhanced content

## Data Structures

### Front Matter Metadata

```javascript
{
  title: String,            // Content title
  level: Number,            // TOC level
  index: Number,            // Position within level
  section: String,          // Section number (e.g., "1.2.3")
  author: String,           // Author information
  tags: Array,              // Categorization tags
  summary: String,          // Brief content summary
  custom: Object            // Any additional custom metadata
}
```

### Processing Options

```javascript
{
  headingOffset: Number,    // Offset heading levels by this amount
  includeImages: Boolean,   // Process and include images
  prettifyUrls: Boolean,    // Clean up URL formatting
  codeHighlight: Boolean,   // Enable code highlighting
  removeComments: Boolean,  // Remove HTML comments
  preserveEmphasis: Boolean // Maintain emphasis formatting
}
```

## YAML Front Matter Format

```yaml
---
title: "Chapter Title"
section: "1.2"
level: 2
index: 2
author: "Book Author"
tags: ["tag1", "tag2"]
summary: "Brief description of content"
---
```

## HTML to Markdown Conversion Rules

1. **Headings**: `<h1>` becomes `# `, `<h2>` becomes `## `, etc.
2. **Emphasis**: `<strong>` becomes `**bold**`, `<em>` becomes `*italic*`
3. **Lists**:
   - `<ul><li>` becomes `- list item`
   - `<ol><li>` becomes `1. list item`
4. **Links**: `<a href="...">text</a>` becomes `[text](link)`
5. **Images**: `<img src="..." alt="...">` becomes `![alt](src)`
6. **Blockquotes**: `<blockquote>` becomes `> quoted text`
7. **Code**:
   - `<code>` becomes `` `code` ``
   - `<pre><code>` becomes triple backtick code blocks
8. **Tables**: HTML tables converted to Markdown table syntax
9. **Line Breaks**: `<br>` becomes two spaces and newline

## Error Handling

- Recover from malformed HTML
- Provide fallback for unsupported HTML elements
- Handle encoding issues gracefully
- Preserve content even when formatting fails

## Integration Points

- Receives HTML content from Content Mapper
- Works with Structure Generator for file organization
- Provides processed content to main importer
- Uses common utilities for path handling and text processing

## Dependencies

- HTML to Markdown converter library
- YAML processor for front matter
- DOM parser for HTML analysis
- Path utilities for resolving references
- Image handling utilities

## Testing Strategy

1. Test conversion of different HTML structures to Markdown
2. Verify front matter generation with various metadata
3. Test internal link processing across nested structures
4. Check image handling and reference updating
5. Test with complex formatting and edge cases

## Edge Cases

- Handle deeply nested HTML structures
- Process content with mixed formatting
- Support non-standard HTML uses
- Manage content with embedded scripts/styles
- Handle HTML entities and special characters