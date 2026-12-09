# Navigation Module Refactoring Plan

## Overview

This document outlines a plan to refactor the Navigation Module functions to reduce their complexity by breaking them down into smaller, more focused utility functions.

## Current Issues

The existing navigation functions (`findNavigationFile`, `parseNavigationDocument`, `parseNavHtml`) are too complex and have several responsibilities, which makes them:

1. Difficult to test
2. Hard to maintain
3. Less reusable
4. More prone to bugs

## Refactoring Goals

1. Improve modularity and separation of concerns
2. Enhance testability through smaller, focused functions
3. Reduce cognitive complexity
4. Improve code readability and maintainability
5. Enable better error handling

## Function Refactoring

### 1. `findNavigationFile` Refactoring

**Current Responsibility**: 
- Find navigation file in EPUB by checking manifest, spine, and file extensions

**Proposed Utility Functions**:

- `findNavInManifest(manifest)`
  - Check manifest for item with properties="nav"
  - Return path if found, null otherwise

- `findNcxInManifest(manifest)`
  - Check manifest for item with media-type="application/x-dtbncx+xml"
  - Return path if found, null otherwise

- `findTocInSpine(spine, manifest)`
  - Check spine for toc attribute
  - Map to manifest item
  - Return path if found, null otherwise

- `findNavByExtension(files)`
  - Search files for nav.xhtml or nav.html
  - Return path and type if found, null otherwise

- `findNcxByExtension(files)`
  - Search files for toc.ncx
  - Return path and type if found, null otherwise

- `resolveNavPath(navPath, opfDir)`
  - Resolve navigation file path relative to OPF directory
  - Return absolute path

**Refactored Main Function**:
```javascript
function findNavigationFile(files, manifest, opfDir) {
  // Try EPUB3 nav in manifest
  const navPath = findNavInManifest(manifest);
  if (navPath) {
    return {
      path: resolveNavPath(navPath, opfDir),
      format: 'nav'
    };
  }

  // Try NCX in manifest or spine
  const ncxPath = findNcxInManifest(manifest) || findTocInSpine(spine, manifest);
  if (ncxPath) {
    return {
      path: resolveNavPath(ncxPath, opfDir),
      format: 'ncx'
    };
  }

  // Search by file extension
  const navByExt = findNavByExtension(files);
  if (navByExt) {
    return navByExt;
  }

  const ncxByExt = findNcxByExtension(files);
  if (ncxByExt) {
    return ncxByExt;
  }

  return null;
}
```

### 2. `parseNavigationDocument` Refactoring

**Current Responsibility**: 
- Parse navigation document content based on format

**Proposed Utility Functions**:

- `determineNavFormat(content, format)`
  - Determine navigation format if not explicitly provided
  - Check for XML or HTML structures
  - Return 'nav' or 'ncx' format

- `validateNavContent(content, format)`
  - Validate that content matches expected format
  - Return boolean indicating validity

**Refactored Main Function**:
```javascript
function parseNavigationDocument(content, format, options = {}) {
  // Determine format if not provided
  const navFormat = format || determineNavFormat(content);
  
  // Validate content format
  if (!validateNavContent(content, navFormat)) {
    throw new Error(`Invalid navigation content for format: ${navFormat}`);
  }

  // Dispatch to appropriate parser
  if (navFormat === 'nav') {
    return parseNavHtml(content, options);
  } else if (navFormat === 'ncx') {
    return parseNcx(content, options);
  }
  
  throw new Error(`Unsupported navigation format: ${navFormat}`);
}
```

### 3. `parseNavHtml` Refactoring

**Current Responsibility**: 
- Parse EPUB3 Navigation Document
- Extract TOC structure from HTML

**Proposed Utility Functions**:

- `loadNavDocument(content)`
  - Parse HTML content into DOM structure
  - Return DOM object

- `findNavElement(doc)`
  - Find `<nav epub:type="toc">` element
  - Return nav element or throw error if not found

- `extractNavList(navElement)`
  - Extract main ordered list from nav element
  - Return list element or null

- `processListItem(li, level)`
  - Process a single list item
  - Extract link and title
  - Return entry object

- `processListItemChildren(li, entry, level)`
  - Process any nested lists in item
  - Update entry with child entries
  - Return updated entry

- `normalizeTocEntry(entry, index, level)`
  - Add standard properties to entry (level, index)
  - Standardize href format
  - Return normalized entry

**Refactored Main Function**:
```javascript
function parseNavHtml(content, options = {}) {
  // Parse HTML
  const doc = loadNavDocument(content);
  
  // Find navigation element
  const navElement = findNavElement(doc);
  
  // Get main list element
  const listElement = extractNavList(navElement);
  if (!listElement) {
    return { entries: [] };
  }
  
  // Process list items recursively
  const entries = processNavList(listElement);
  
  return { entries };
}

function processNavList(listElement, level = 1, parent = null) {
  const entries = [];
  const items = listElement.querySelectorAll(':scope > li');
  
  items.forEach((item, index) => {
    // Process item to get base entry
    const entry = processListItem(item, level);
    
    // Process children if any
    processListItemChildren(item, entry, level + 1);
    
    // Normalize and add to entries
    entries.push(normalizeTocEntry(entry, index, level));
  });
  
  return entries;
}
```

## Testing Strategy

Introduce unit tests for each small utility function:

1. `findNavInManifest` - Test with various manifest structures
2. `findNcxInManifest` - Test with different manifest formats
3. `findTocInSpine` - Test with various spine configurations
4. `loadNavDocument` - Test with valid and invalid HTML
5. `findNavElement` - Test with different nav structures
6. `processListItem` - Test with various list item formats
7. etc.

## Implementation Plan

1. Extract utility functions from existing code
2. Write unit tests for each utility function
3. Refactor main functions to use utility functions
4. Add integration tests for the main functions
5. Document each function with JSDoc comments

## Success Criteria

1. Each function has a single responsibility
2. All utility functions have comprehensive unit tests
3. Main functions have integration tests
4. Cyclomatic complexity is reduced (target: < 10 per function)
5. Functions are well-documented
6. Code is more maintainable and easier to understand