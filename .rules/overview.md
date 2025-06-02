# Booksmith Project Overview

## Mission

To provide a versatile library and command-line tool for converting books between various formats using a simplified markdown folder structure as an intermediate representation.

## Core Objectives

1. **Format Conversion**
   - Enable seamless conversion between different book formats
   - Use structured markdown as an intermediate representation
   - Support the conversion flow: `[Source Format] → Structured Markdown → [Target Format]`

2. **Content Structure Preservation**
   - Maintain book structure during conversion processes
   - Preserve table of contents hierarchy
   - Retain metadata across conversions

3. **Editing Flexibility**
   - Allow book content to be edited using any text editor or markdown tool
   - Support front matter for embedding metadata within content sections

## Supported Formats

### Import (Source Formats)
- EPUB (implemented)
- DOCX (planned)
- PDF (planned)
- GitBook (planned)

### Export (Target Formats)
- EPUB (implemented)
- GitBook (planned)

## Key Features

- **Format Conversion**: Transform books between multiple formats
- **Intelligent TOC Processing**: Automatically extract and preserve table of contents structure
- **Metadata Preservation**: Maintain book metadata across conversions
- **Front Matter Support**: Embed and reference metadata within content sections
- **Validation**: Check for structural issues before export
- **Clean-up Tools**: Fix formatting issues in existing books

## Usage Scenarios

1. **Content Creators**
   - Convert existing books to editable markdown
   - Make changes with familiar tools
   - Export to distribution formats

2. **Publishers**
   - Standardize book structure
   - Clean up poorly formatted books
   - Validate books before publication

3. **Developers**
   - Use API for programmatic book manipulation
   - Integrate book processing into publishing workflows
   - Extend functionality for specialized formats

## Project Components

1. **Command Line Interface**: For direct user interaction
2. **JavaScript API**: For programmatic book manipulation
3. **Core Conversion Engine**: Handles the format transformations
4. **Validation System**: Ensures content quality and structure

## Workflow Philosophy

Focus on a structured, predictable conversion process that maintains content integrity while providing flexibility to authors and publishers.