# EPUB TOC-Based Import Process

## Overview

This document outlines the approach for importing EPUB files using the Table of Contents (TOC) to create a hierarchical file structure.

The process leverages the structured navigation information available in EPUB files (either through toc.ncx for EPUB2 or nav.xhtml for EPUB3) to organize content into a meaningful directory structure that preserves the original document's hierarchy.

## Goals

- Create a hierarchical folder structure that mirrors the document's organization
- Preserve section/chapter relationships as defined in the TOC
- Generate meaningful file and folder names with proper numbering
- Include comprehensive metadata as front matter in each Markdown file
- Provide fallback mechanisms when TOC isn't available

## Process Flow

1. **Extract EPUB Content**
   - Unzip the EPUB file
   - Identify and parse the OPF file to get content structure
   - Locate navigation documents (toc.ncx or nav.xhtml)

2. **Parse Navigation Structure**
   - For EPUB3: Parse the Navigation Document (nav.xhtml)
   - For EPUB2: Parse the NCX file (toc.ncx)
   - Extract TOC hierarchy, including levels, titles, and content references

3. **Map TOC to Content Files**
   - Associate each TOC entry with its corresponding content file
   - Handle fragment identifiers (#section references) appropriately

5. **Generate Hierarchical Structure**
   - Create a folder structure that reflects the TOC hierarchy
   - Use numbered prefixes (01-, 02-, etc.) for files and folders
   - Name format: `{number}-{slug}` (e.g., "01-introduction")
   - For each chapter with subsections:
     - Create a markdown file with the chapter content (e.g., "02-chapter-one.md")
     - Create a folder with the same name for subsections (e.g., "02-chapter-one/")
   - This dual file/folder approach allows both chapter content and subsections to exist with clear organization

5. **Process Content Files**
   - Convert HTML content to Markdown
   - Add front matter with metadata (title, order, level, etc.)
   - Place content in appropriate location in the folder structure

6. **Handle Assets**
   - Process and copy referenced assets (images, etc.)
   - Maintain proper references in the converted content

## Folder and File Structure

The resulting structure will follow this pattern:

```
book-title/
├── 01-introduction.md
├── 02-chapter-one.md         # Contains the main chapter content
├── 02-chapter-one/           # Folder for chapter subsections
│   ├── 01-section-one.md     # First section of Chapter One
│   └── 02-section-two.md     # Second section of Chapter One
├── 03-chapter-two.md         # Contains the main chapter content
├── 03-chapter-two/           # Folder for chapter subsections  
│   └── 01-section-one.md     # First section of Chapter Two
└── assets/                   # Asset directory for images, etc.
    ├── image1.jpg
    └── image2.png
```

This structure ensures that:
1. Each chapter has its own markdown file containing the main chapter content
2. Sections within a chapter are organized in a folder with the same name as the chapter file
3. The numbering scheme maintains correct ordering in file explorers
4. The relationship between chapters and their sections is clear and intuitive

## Front Matter Format

Each Markdown file will include front matter with metadata:

```markdown
---
title: "Chapter Title"
order: 2
level: 1
section: "2"
---

# Chapter Title

Content starts here...
```

## Handling Special Cases

### Missing TOC

If no TOC is found, fall back to a simpler import process:
- Create a flat structure based on content order in the OPF file
- Use chapter titles or generate default titles if none are found

### Complex TOC Structures

For complex TOC structures:
- Handle multiple levels of nesting (unlimited depth)
- Preserve cross-references and internal links when possible
- Maintain parent-child relationships in the folder structure

### Incomplete TOC

If the TOC doesn't reference all content:
- Process TOC-referenced content with full hierarchical structure
- Place non-referenced content in an "additional-content" directory or section

## Implementation Notes

1. The TOC parser should handle both EPUB2 and EPUB3 navigation structures
2. File/folder names should use URL-safe slugs derived from section titles
3. Section numbering should be consistent with the original document
4. Front matter should preserve any available metadata about each section
5. Enable configuration options to control TOC processing behavior

## Configuration Options

The TOC import process should support the following configuration options:

- `useToc`: Enable/disable TOC-based import (default: true)
- `createFolderStructure`: Whether to create nested folders (default: true) 
- `includeIndex`: Create index files for folders (default: true)
- `keepFragments`: Preserve fragment identifiers in internal links (default: true)
- `tocLevelLimit`: Maximum TOC depth to process (default: unlimited)