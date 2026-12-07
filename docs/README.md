# Booksmith Documentation

Booksmith is a versatile library and command-line tool designed to convert books between various formats using a simplified markdown folder structure as an intermediate representation.

## Table of Contents

1. [Overview](#overview)
2. [Book Structure](#book-structure)
3. [Format Support](#format-support)
4. [Core Features](#core-features)
5. [Workflow](#workflow)
6. [Code Architecture](#code-architecture)
7. [Implementation Plan](#implementation-plan)
8. [Requirements](#requirements)

## Overview

Booksmith enables you to:
- Import books from various formats (DOCX, PDF, EPUB, GitBook) into a structured markdown folder
- Edit your book content using any text editor or markdown tool
- Export your book to different formats (EPUB, GitBook) with consistent styling

The conversion flow is:
```
[Source Format] → Structured Markdown → [Target Format]
```

## Book Structure

### In Memory Structure
During processing, Booksmith represents books as:
```
{
  "metadata": { /* book metadata */ },
  "contents": [ /* book content sections */ ],
  "assets": [ /* book resources */ ]
}
```

### On-Disk Structure

When saved to disk, a Booksmith book consists of:

- A root folder containing:
  - `book.json` - Contains metadata such as author, title, cover image, and formatting options
  - Numbered markdown files and folders representing the book's structure
  - An `assets` folder for images and other resources
  - Markdown files and folders with markdown files

Each markdown file contains:
- YAML front matter with attributes (title, section number, etc.)
- Content for that section
- References to front matter attributes when needed

Files and folders are numbered according to their sequence in the book, which may differ from section numbers (e.g., preambles and prefaces may come before numbered chapters).

#### Example Structure

```
my-book/           # Book content in Markdown
├── 01-preface.md
├── 02-introduction.md
├── 03-chapters.md
├── 03-chapters/
│   ├── 01-chapter1.md
│   ├── 02-chapter2.md
│   └── 03-chapter3.md
├── assets/            # Images, styles, and other assets
│   ├── images/
│   └── styles/
├── book.json          # Book metadata
├── config.json        # Configuration options
└── .build/            # Build outputs (generated)
```

#### Front Matter Example

Each markdown file includes YAML front matter at the top:

```markdown
---
title: "Chapter 1: Getting Started"
author: "Jane Doe"
chapter: 1
section: 2
tags: ["introduction", "basics"]
summary: "An overview of the basic concepts covered in this book."
---

# Chapter 1: Getting Started

The content of the chapter begins here...
```

## Format Support

### Import From

- EPUB files (implemented)
- PDF (planned)
- Git book (planned)
- Word (doc, docx) (planned)

### Output Formats

- EPUB (implemented)
- Gitbook (planned)

## Core Features

- **Format Conversion**: Transform books between multiple formats
- **Intelligent TOC Processing**: Automatically extract and preserve table of contents structure
- **Metadata Preservation**: Maintain book metadata across conversions
- **Front Matter Support**: Embed and reference metadata within content sections
- **Validation**: Check for structural issues before export
- **Clean-up Tools**: Fix formatting issues in existing books

## Workflow

### Import Process

1. Read and process the source document
2. Identify segments from the table of contents
3. Break down the original source into hierarchical sections
4. Convert sections to markdown and write to disk as a nested structure
5. Separate metadata and TOC as JSON files included in the target folder

### Export Process
1. Read metadata and TOC from the markdown structure
2. Validate numbering, front matter, and structure; report any issues
3. Fix/clean folder and file naming (number prefix followed by lowercase title)
4. Convert the validated structure to the target format

## Code Architecture

For details on the code organization and architecture, see:
- [Code Structure](structure.md) - Describes the modular organization and API design

## Implementation Plan

For information on the development roadmap and implementation phases:
- [Implementation Plan](plan.md) - Contains the phased implementation approach

## Requirements

For detailed specifications on supported formats and features:
- [Requirements](requirements.md) - Contains detailed requirements for all features and formats

## Goals and Objectives

The primary objectives of Booksmith are:

1. **Format-Agnostic Content Creation**: Allow authors to focus on content rather than formatting
2. **Multi-Format Support**: Provide seamless conversion between different document formats
3. **Content Organization**: Help authors organize their content with proper structure
4. **Content Cleanup**: Provide tools to clean up and improve messy content from existing books
5. **Vectorization Support**: Enable the creation of structured book data for vector embeddings and retrieval

## Use Cases

1. **Book Authoring**: Write books in Markdown and export to publication-quality formats
2. **Documentation Management**: Maintain documentation in a format-agnostic way
3. **Content Restoration**: Clean up poorly formatted EPUBs or other documents
4. **Content Analysis**: Prepare content for AI analysis through structured extraction
5. **Publishing Workflow**: Streamline the process from content creation to publication

For additional information or to contribute to the project, please visit the main [README](https://github.com/jerrythomas/booksmith#readme).