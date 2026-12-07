> **Superseded (2026-12-07)** by the OpenSpec change `m6-epub-import-fidelity`
> (`openspec/changes/archive/…-m6-epub-import-fidelity` once archived) and the `epub-import`
> spec. Kept for history; the functions tracked below were replaced by `src/formats/epub/`
> `package.js`, `manifest.js`, `navigation.js` (`extractTocFromEpub`), `plan.js`, `split.js`,
> `html-to-md.js`, `convert.js`, `metadata.js` and `import.js`.

# EPUB TOC-Based Import Implementation Tracking

## Navigation Module (`navigation.js`)

| Function | Status | Notes |
|----------|--------|-------|
| `findNavigationFile(files, manifest, opfDir)` | Completed | Locate navigation file in EPUB |
| `parseNavigationDocument(content, format, options)` | Completed | Main entry point for navigation parsing |
| `parseNavHtml(content, options)` | Completed | Parse EPUB3 nav.xhtml |
| `parseNcx(content, options)` | Not Started | Parse EPUB2 toc.ncx |
| `processNavList(listElement, level, parent)` | Not Started | Process HTML lists for hierarchy |
| `processNavPoints(navPoints, level, parent)` | Not Started | Process NCX navPoints for hierarchy |
| `normalizeTocEntry(entry)` | Not Started | Standardize TOC entries |

## Content Mapper Module (`content-mapper.js`)

| Function | Status | Notes |
|----------|--------|-------|
| `mapTocToContent(toc, contents, files, basePath)` | Not Started | Connect TOC entries to content |
| `resolveContentPath(href, basePath, files)` | Not Started | Resolve relative paths in href |
| `extractContentFragment(htmlContent, fragmentId, options)` | Not Started | Extract content by fragment ID |
| `flattenTocWithContent(toc, contentMap, options)` | Not Started | Create flat array of TOC with content |
| `generateContentMap(mappedContent)` | Not Started | Create lookup dictionary for content |
| `processContentMetadata(tocEntry, content)` | Not Started | Generate metadata for content |

## Structure Generator Module (`structure-gen.js`)

| Function | Status | Notes |
|----------|--------|-------|
| `generateStructure(mappedContent, options)` | Not Started | Create hierarchical file structure |
| `createFileEntry(content, index, level, parentPath)` | Not Started | Create file entry with metadata |
| `generateFileName(title, index)` | Not Started | Generate consistent file names |
| `slugify(title)` | Not Started | Convert title to URL-safe slug |
| `generateChapterFolders(structuredContent, options)` | Not Started | Create folders for chapters |
| `assignSectionNumbers(structuredContent)` | Not Started | Add hierarchical section numbers |
| `createIndexFiles(folders, options)` | Not Started | Create index files for folders |

## HTML Processor Module (`html-processor.js`)

| Function | Status | Notes |
|----------|--------|-------|
| `processContent(htmlContent, metadata, options)` | Not Started | Convert HTML to Markdown with front matter |
| `addFrontMatter(content, metadata)` | Not Started | Add YAML front matter |
| `convertHtmlToMarkdown(html, options)` | Not Started | Convert HTML to Markdown |
| `processInternalLinks(content, linkMap, options)` | Not Started | Update internal links |
| `processImages(content, imageMap, basePath, options)` | Not Started | Process image references |
| `extractHeadingStructure(html)` | Not Started | Extract heading hierarchy |
| `sanitizeHtml(html, options)` | Not Started | Clean HTML before conversion |
| `enhanceMarkdown(markdown, options)` | Not Started | Enhance Markdown with features |

## Main Importer Module (`importer.js`)

| Function | Status | Notes |
|----------|--------|-------|
| `importEpub(source, options)` | Not Started | Main entry point for EPUB import |
| `importWithToc(epub, options)` | Not Started | Import using TOC structure |
| `fallbackImport(epub, options)` | Not Started | Spine-based fallback import |
| `extractEpubPackage(source)` | Not Started | Extract and parse EPUB package |
| `processAssets(epub, mappedContent, options)` | Not Started | Process and extract assets |
| `buildBook(mappedContent, structure, assets, metadata, options)` | Not Started | Build final Book object |

## Integration Status

| Component | Status | Notes |
|-----------|--------|-------|
| Navigation Parsing | Not Started | |
| Content Mapping | Not Started | |
| Structure Generation | Not Started | |
| HTML Processing | Not Started | |
| Asset Handling | Not Started | |
| CLI Integration | Not Started | |
| API Integration | Not Started | |

## Testing Status

| Test Type | Status | Coverage |
|-----------|--------|----------|
| Unit Tests: Navigation | Not Started | 0% |
| Unit Tests: Content Mapping | Not Started | 0% |
| Unit Tests: Structure Gen | Not Started | 0% |
| Unit Tests: HTML Processing | Not Started | 0% |
| Integration Tests | Not Started | 0% |
| End-to-End Tests | Not Started | 0% |

## Implementation Phases

- [ ] **Phase 1**: Navigation Module
- [ ] **Phase 2**: Content Mapping Module
- [ ] **Phase 3**: Structure Generation Module
- [ ] **Phase 4**: HTML Processing Module
- [ ] **Phase 5**: Main Importer Integration
- [ ] **Phase 6**: Final Integration

## Current Focus

Currently focusing on refactoring Navigation Module functions to reduce complexity by breaking them into smaller utility functions.

## Next Steps

1. Refactor `findNavigationFile()` - break into smaller utility functions
2. Refactor `parseNavigationDocument()` - improve modularity
3. Refactor `parseNavHtml()` - extract helper functions
4. Implement `parseNcx()` using modular approach
5. Add tests for navigation parsing

## Notes

- The Navigation Module has been partially implemented but needs refactoring
- Need to reduce complexity of existing functions by extracting utility functions
- Each function should have corresponding unit tests
- Early integration testing should verify navigation parsing works with real EPUB files
- Focus on modular design to improve maintainability and testability