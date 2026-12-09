# TOC Import System - Class Diagram

```mermaid
classDiagram
    class TocImporter {
        +import(source, options) Book
    }
    
    class NavigationParser {
        <<interface>>
        +parse(content) TocStructure
    }
    
    class EpubNavigationParser {
        +parseNavDocument(navContent) TocStructure
        +parseNcxDocument(ncxContent) TocStructure
        +findNavigationFile(files, manifest, opfDir) NavFile
    }
    
    class ContentMapper {
        +mapTocToContent(toc, contents, files, basePath) MappedContent[]
    }
    
    class StructureGenerator {
        +generateStructure(mappedContent, options) FileStructure
    }
    
    class ContentProcessor {
        +processContent(content, type) string
        +addFrontMatter(content, metadata) string
    }
    
    class TocUtilities {
        +flattenToc(toc) FlatTocEntry[]
        +generateFilePaths(flatToc) FilePath[]
        +slugify(title) string
    }
    
    class ImportOptions {
        +useToc: boolean
        +createFolderStructure: boolean
        +includeIndex: boolean
        +keepFragments: boolean
        +tocLevelLimit: number
    }
    
    class TocStructure {
        +entries: TocEntry[]
    }
    
    class TocEntry {
        +title: string
        +href: string
        +level: number
        +children: TocEntry[]
    }
    
    class MappedContent {
        +tocEntry: TocEntry
        +content: string
        +path: string
    }
    
    class FileStructure {
        +files: FileEntry[]
    }
    
    class FileEntry {
        +path: string
        +content: string
        +metadata: object
    }
    
    TocImporter --> NavigationParser: uses
    TocImporter --> ContentMapper: uses
    TocImporter --> StructureGenerator: uses
    TocImporter --> ContentProcessor: uses
    TocImporter --> ImportOptions: configures with
    
    NavigationParser <|.. EpubNavigationParser: implements
    
    EpubNavigationParser --> TocStructure: produces
    ContentMapper --> MappedContent: produces
    StructureGenerator --> FileStructure: produces
    
    TocUtilities --> TocStructure: manipulates
    
    TocStructure o-- TocEntry: contains
    FileStructure o-- FileEntry: contains
    
    ContentProcessor --> TocUtilities: uses
    StructureGenerator --> TocUtilities: uses
    ContentMapper --> TocUtilities: uses
```

## Component Responsibilities

1. **TocImporter**: Coordinates the entire import process
2. **NavigationParser**: Extracts TOC structure from formats (interface)
3. **EpubNavigationParser**: EPUB-specific implementation of NavigationParser
4. **ContentMapper**: Maps TOC entries to actual content
5. **StructureGenerator**: Creates hierarchical file structure
6. **ContentProcessor**: Handles content conversion and enhancement
7. **TocUtilities**: Provides utility functions for TOC processing

## Data Structures

1. **TocStructure**: Hierarchical representation of TOC
2. **TocEntry**: Single entry in TOC with its metadata
3. **MappedContent**: TOC entry mapped to actual content
4. **FileStructure**: Represents output file structure
5. **FileEntry**: Single file in the output structure
6. **ImportOptions**: Configuration for import process

## Flow Sequence

```mermaid
sequenceDiagram
    participant Client
    participant Importer as TocImporter
    participant Parser as NavigationParser
    participant Mapper as ContentMapper
    participant Generator as StructureGenerator
    participant Processor as ContentProcessor
    
    Client->>Importer: import(source, options)
    Importer->>Parser: parse(navigationFile)
    Parser-->>Importer: tocStructure
    Importer->>Mapper: mapTocToContent(tocStructure, contents)
    Mapper-->>Importer: mappedContent
    Importer->>Generator: generateStructure(mappedContent, options)
    Generator-->>Importer: fileStructure
    Importer->>Processor: processContent(fileStructure)
    Processor-->>Importer: processedFiles
    Importer-->>Client: book
```