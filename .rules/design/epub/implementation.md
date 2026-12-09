# EPUB TOC-Based Import Implementation Plan

## Phase 1: Navigation Module

### Step 1: Navigation File Detection
- Implement `findNavigationFile()` function to locate navigation document
- Support detection of both EPUB3 nav.xhtml and EPUB2 toc.ncx
- Add fallback mechanism for non-standard navigation files

### Step 2: EPUB3 Navigation Parsing
- Implement `parseNavHtml()` to extract TOC from nav.xhtml
- Handle nested lists for hierarchy
- Extract links and text content
- Create standardized TOC structure

### Step 3: EPUB2 NCX Parsing
- Implement `parseNcx()` to extract TOC from toc.ncx
- Process navPoint elements recursively
- Handle playOrder and nesting
- Convert to the same structure as EPUB3 parser

### Step 4: Integration & Testing
- Create unified `parseNavigationDocument()` function
- Add comprehensive tests with sample navigation files
- Ensure consistent output format regardless of input format

## Phase 2: Content Mapping Module

### Step 1: Path Resolution
- Implement `resolveContentPath()` function
- Handle relative paths in href attributes
- Process fragment identifiers

### Step 2: Content Extraction
- Implement `extractContentFragment()` for section extraction
- Support fragment-based content selection
- Add fallback for missing fragments

### Step 3: TOC to Content Mapping
- Implement `mapTocToContent()` function
- Connect TOC entries to content files
- Generate metadata for each content section
- Create complete mapping structures

### Step 4: Testing with Sample Content
- Test with various EPUB content structures
- Verify fragment handling
- Confirm proper metadata generation

## Phase 3: Structure Generation Module

### Step 1: File Path Generation
- Implement `slugify()` and `generateFileName()` functions
- Create consistent naming conventions
- Add numeric prefixing for ordering

### Step 2: Hierarchy Generation
- Implement `generateStructure()` for file hierarchy
- Create parent-child folder relationships
- Support both files and directories with same base name

### Step 3: Metadata Enhancement
- Add section numbering
- Generate front matter data
- Preserve hierarchical relationships

### Step 4: Testing Structure Generation
- Test with various TOC hierarchies
- Verify correct file/folder naming
- Confirm preservation of structure

## Phase 4: HTML Processing Module

### Step 1: HTML to Markdown Conversion
- Implement `convertHtmlToMarkdown()` function
- Handle various HTML formatting constructs
- Preserve structure and styling

### Step 2: Front Matter Generation
- Implement `addFrontMatter()` function
- Format metadata as YAML
- Add to beginning of content

### Step 3: Link Processing
- Implement `processInternalLinks()` function
- Update links to reflect new file structure
- Preserve fragment identifiers when needed

### Step 4: Asset Handling
- Implement `processImages()` function
- Extract and reference embedded images
- Update image links in content

## Phase 5: Main Importer Integration

### Step 1: TOC-Based Import Flow
- Implement `importWithToc()` function
- Orchestrate the full import process
- Connect all modules together

### Step 2: Fallback Mechanism
- Implement `fallbackImport()` function
- Support spine-based import when TOC unavailable
- Ensure graceful degradation

### Step 3: Configuration Options
- Add support for all import options
- Create option validation
- Provide sensible defaults

### Step 4: Testing & Refinement
- End-to-end testing with various EPUB files
- Performance optimization
- Error handling improvements

## Phase 6: Final Integration

### Step 1: CLI Command Update
- Update `import` command to use new functionality
- Add appropriate options to CLI
- Update documentation

### Step 2: API Integration
- Ensure API methods support new functionality
- Maintain backward compatibility
- Add new options where needed

### Step 3: Documentation
- Create comprehensive documentation
- Add examples and usage guidelines
- Document known limitations

### Step 4: Final Testing
- End-to-end testing with real-world EPUBs
- Performance testing with large books
- Edge case handling verification

## Implementation Timeline

| Phase | Estimated Time | Dependencies |
|-------|----------------|--------------|
| Navigation Module | 1 week | None |
| Content Mapping | 1 week | Navigation Module |
| Structure Generation | 1 week | Content Mapping |
| HTML Processing | 1-2 weeks | None |
| Main Importer | 1 week | All previous modules |
| Final Integration | 1 week | All previous phases |

## Key Challenges

1. **Handling Various EPUB Structures**: EPUBs can vary significantly in structure and navigation
2. **Fragment Handling**: Properly extracting content based on fragment identifiers
3. **Link Updating**: Ensuring internal links remain functional after restructuring
4. **Performance with Large Books**: Optimizing for books with extensive content and complex structure
5. **Error Recovery**: Providing graceful fallbacks for problematic files

## Success Criteria

1. Successful import of both EPUB2 and EPUB3 formats
2. Creation of hierarchical folder structure matching TOC
3. Proper handling of chapters and nested sections
4. Accurate conversion of content to Markdown
5. Preservation of links and references
6. Extraction and inclusion of images and other assets
7. Generation of complete, valid front matter