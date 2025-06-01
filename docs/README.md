# Booksmith

## Goals and Objectives

Booksmith is a tool designed to simplify the process of working with books and documentation in various formats. The primary objectives are:

1. **Format-Agnostic Content Creation**: Allow authors to focus on content rather than formatting, using Markdown or variants like Rmarkdown and Jupyter notebooks.

2. **Multi-Format Support**: Provide seamless conversion between different document formats including:

   - Markdown → EPUB/PDF/HTML
   - EPUB → Markdown structure
   - PDF → Markdown structure
   - DOC/DOCX → Markdown structure

3. **Content Organization**: Help authors organize their content with proper structure, metadata, and assets in a standardized way.

4. **Content Cleanup**: Provide tools to clean up and improve messy content from existing books, especially those in EPUB format.

5. **Vectorization Support**: Enable the creation of structured book data that can be used for vector embeddings and retrieval.

## Core Features

- **Format Conversion**: Convert between different document formats while preserving structure, content, and metadata
- **Content Extraction**: Extract and organize text, images, and metadata from various document formats
- **Content Organization**: Organize content into a structured Markdown project with proper metadata
- **Content Enhancement**: Clean up and improve the quality of extracted content
- **Publishing**: Export organized content into polished output formats

## Use Cases

1. **Book Authoring**: Write books in Markdown and export to publication-quality formats
2. **Documentation Management**: Maintain documentation in a format-agnostic way
3. **Content Restoration**: Clean up poorly formatted EPUBs or other documents
4. **Content Analysis**: Prepare content for AI analysis through structured extraction
5. **Publishing Workflow**: Streamline the process from content creation to publication

## Architecture

Booksmith uses a modular adapter-based architecture that allows for:

- Input adapters for different source formats (PDF, EPUB, DOC, etc.)
- Output adapters for different target formats (EPUB, PDF, HTML, etc.)
- Processing pipelines that transform and enhance content
- A unified book object model for consistent representation

## Project Structure

```
book-project/
├── content/           # Book content in Markdown
│   ├── 01-preface.md
│   ├── 02-introduction.md
│   └── 03-chapters/
│       ├── 01-chapter1.md
│       ├── 02-chapter2.md
│       └── 03-chapter3.md
├── assets/            # Images, styles, and other assets
│   ├── images/
│   └── styles/
├── metadata.json      # Book metadata
├── config.json        # Configuration options
└── .build/            # Build outputs (generated)
```

## Getting Started

See the [requirements](requirements.md) for detailed information on supported formats and features.

For information about the codebase organization, see the [structure](structure.md) document.

To understand the implementation roadmap, see the [plan](plan.md) document.
