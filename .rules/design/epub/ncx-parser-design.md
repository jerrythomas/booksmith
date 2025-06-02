# NCX Parser Module Design

## Overview

This document outlines the design for the NCX parser module, which is responsible for extracting TOC structure from EPUB2 NCX (Navigation Control file for XML) documents.

## Purpose

The NCX parser module will:
1. Parse EPUB2 toc.ncx files to extract hierarchical navigation structure
2. Convert the XML-based navPoints into a standardized TOC structure
3. Preserve hierarchical relationships and document organization
4. Handle various NCX structures and edge cases

## Module Structure

### Main Function

**`parseNcx(content, options = {})`**
- **Purpose**: Top-level function to parse NCX content
- **Parameters**: 
  - `content`: XML content of NCX document
  - `options`: Optional parsing configuration
- **Returns**: Standardized TOC structure object

### Utility Functions

**`parseNcxXml(content)`**
- **Purpose**: Parse XML content into DOM structure
- **Parameters**: `content` - NCX XML content
- **Returns**: XML DOM object
- **Error Handling**: Throws error on invalid XML

**`findNavMap(doc)`**
- **Purpose**: Locate the navMap element in NCX document
- **Parameters**: `doc` - XML DOM object
- **Returns**: navMap element or null
- **Error Handling**: Returns null if not found

**`extractDocTitle(doc)`**
- **Purpose**: Extract document title from docTitle element
- **Parameters**: `doc` - XML DOM object
- **Returns**: Title string or null
- **Notes**: Used for fallback if TOC entries lack titles

**`processNavPoints(navPoints, level = 1, parentPath = '')`**
- **Purpose**: Process array of navPoint elements recursively
- **Parameters**: 
  - `navPoints`: Array or NodeList of navPoint elements
  - `level`: Current nesting level (defaults to 1)
  - `parentPath`: Path prefix for section numbering
- **Returns**: Array of processed TOC entries
- **Notes**: Recursively processes nested navPoint elements

**`processNavPoint(navPoint, index, level, parentPath)`**
- **Purpose**: Process single navPoint element
- **Parameters**: 
  - `navPoint`: navPoint XML element
  - `index`: Position within siblings
  - `level`: Current nesting level
  - `parentPath`: Path prefix for section numbering
- **Returns**: TOC entry object
- **Notes**: Extracts metadata and content from navPoint

**`extractNavLabel(navPoint)`**
- **Purpose**: Extract text label from navPoint's navLabel
- **Parameters**: `navPoint` - navPoint XML element
- **Returns**: Text content of label or empty string
- **Notes**: Handles different XML structures

**`extractNavContent(navPoint)`**
- **Purpose**: Extract target link from navPoint's content
- **Parameters**: `navPoint` - navPoint XML element
- **Returns**: Link target (href) or empty string
- **Notes**: Handles different XML structures

**`extractPlayOrder(navPoint)`**
- **Purpose**: Get playOrder attribute value
- **Parameters**: `navPoint` - navPoint XML element
- **Returns**: Play order number or null
- **Notes**: Used for ordering when available

**`getChildNavPoints(navPoint)`**
- **Purpose**: Get all child navPoint elements
- **Parameters**: `navPoint` - navPoint XML element
- **Returns**: Array or NodeList of child navPoint elements
- **Notes**: Handles different XML structures

**`normalizeNcxEntry(entry, index)`**
- **Purpose**: Standardize NCX entry format
- **Parameters**: 
  - `entry` - Extracted TOC entry
  - `index` - Position if playOrder not available
- **Returns**: Normalized entry object
- **Notes**: Ensures consistent structure with nav parser output

## Data Structures

### Input NCX Structure

The NCX document typically follows this structure:
```xml
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/">
  <head>...</head>
  <docTitle><text>Book Title</text></docTitle>
  <navMap>
    <navPoint id="navpoint-1" playOrder="1">
      <navLabel><text>Chapter 1</text></navLabel>
      <content src="chapter1.xhtml"/>
      <navPoint id="navpoint-1-1" playOrder="2">
        <navLabel><text>Section 1.1</text></navLabel>
        <content src="chapter1.xhtml#section1-1"/>
      </navPoint>
    </navPoint>
    <!-- More navPoints -->
  </navMap>
</ncx>
```

### Output TOC Structure

The parser will produce a standardized TOC structure:
```javascript
{
  entries: [
    {
      title: "Chapter 1",
      href: "chapter1.xhtml",
      level: 1,
      index: 0,
      playOrder: 1,
      children: [
        {
          title: "Section 1.1",
          href: "chapter1.xhtml#section1-1",
          level: 2,
          index: 0,
          playOrder: 2,
          children: []
        }
      ]
    }
    // More entries
  ]
}
```

## Process Flow

1. Parse XML content
2. Find navMap element
3. Extract document title (optional fallback)
4. Process top-level navPoints
5. For each navPoint:
   - Extract label text as title
   - Extract content src as href
   - Process child navPoints recursively
   - Set level based on nesting depth
   - Set ordering based on playOrder or position
6. Return standardized TOC structure

## Error Handling

- Return empty entries array for missing navMap
- Use empty string for missing labels
- Use index for missing playOrder
- Skip navPoints with missing content src
- Provide fallback for malformed navPoints

## Edge Cases

- **Invalid XML**: Return appropriate error message
- **Missing navMap**: Return empty TOC structure
- **Complex Nesting**: Support unlimited depth
- **Duplicate IDs**: Handle by appending index
- **Missing Labels**: Use position number as fallback
- **Non-Standard NCX**: Support variations in structure

## Testing Strategy

1. Test with valid NCX files of varying complexity
2. Test with malformed or non-standard NCX files
3. Test edge cases (deep nesting, missing attributes)
4. Test each utility function individually
5. Compare output with expected TOC structure