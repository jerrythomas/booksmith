# epub-import Specification

## Purpose

Convert an EPUB 2 or EPUB 3 package into a Booksmith Markdown folder that keeps the book's
structure, formatting, assets, internal links and metadata, so it reads like the original.

## Requirements

### Requirement: Formatting is preserved

Import SHALL convert XHTML content to GitHub-flavoured Markdown, keeping headings, emphasis,
links, ordered and unordered lists, tables, code, blockquotes and images. Markup with no Markdown
equivalent SHALL be kept as sanitised inline HTML and SHALL NOT be silently dropped.

#### Scenario: Chapter with mixed formatting

- **GIVEN** an EPUB chapter containing `<h2>`, `<em>`, a `<table>`, an `<ol>` and an `<img alt="Map">`
- **WHEN** the EPUB is imported
- **THEN** the resulting Markdown contains a `##` heading, `*…*` emphasis, a GFM table, a numbered
  list and `![Map](…)`

#### Scenario: Script content is not carried over

- **GIVEN** a chapter containing `<script>` and an element with an `onclick` attribute
- **WHEN** the EPUB is imported
- **THEN** neither the script nor the `onclick` attribute appears in the Markdown

### Requirement: Structure follows the table of contents

Import SHALL split content along the book's table of contents, using the EPUB3 navigation
document if present, else the EPUB2 NCX, else the spine order. Nested entries SHALL become numbered
folders, with each file and folder numbered in reading order.

#### Scenario: Nested TOC becomes folders

- **GIVEN** a TOC with "Part I" containing "Chapter 1" and "Chapter 2"
- **WHEN** the EPUB is imported
- **THEN** the output contains `01-part-i/01-chapter-1.md` and `01-part-i/02-chapter-2.md`, and Part I's
  own text (if any) is in `01-part-i/README.md`

#### Scenario: EPUB2 book without a nav document

- **GIVEN** an EPUB 2 package with only `toc.ncx`
- **WHEN** it is imported
- **THEN** the folder structure follows the NCX `navPoint` hierarchy

#### Scenario: Fragment-targeted TOC entries

- **GIVEN** TOC entries `ch1.xhtml#s1` and `ch1.xhtml#s2` pointing into one file
- **WHEN** it is imported
- **THEN** two Markdown files are produced, cut at the `s1` and `s2` anchors, and no text is duplicated
  or lost

### Requirement: Assets and links survive import

Import SHALL extract every manifest asset under the book's `assets/` folder, keeping its
relative folder structure below it, and SHALL rewrite image references, the cover and internal
links to point at the imported files and heading slugs. Links that cannot be resolved SHALL be
reported as warnings.

#### Scenario: Same filename in two folders

- **GIVEN** assets `images/a/fig.png` and `images/b/fig.png`
- **WHEN** the EPUB is imported
- **THEN** both files exist at distinct paths and each image reference points at the right one

#### Scenario: Assets are kept together

- **GIVEN** an EPUB with `cover.jpeg` beside its package document and `Images/map.png` below it
- **WHEN** the EPUB is imported
- **THEN** the files are written to `assets/cover.jpeg` and `assets/Images/map.png`
- **AND** `book.json` names `assets/cover.jpeg` as the cover and image references use the new paths

#### Scenario: Cross-chapter link

- **GIVEN** a link `ch3.xhtml#results` where `#results` is on the heading "Results"
- **WHEN** the EPUB is imported
- **THEN** the link becomes a relative link to the imported chapter file ending in `#results`

### Requirement: The archive is untrusted

Import SHALL resolve every href inside the EPUB package and SHALL reject any that escape it
(`..` or absolute paths). It SHALL refuse archives over 10,000 entries, 100 MB in one entry or
512 MB uncompressed in total, with a clear error and nothing written. It SHALL refuse a non-empty
output folder unless `--force` is given.

#### Scenario: Escaping href

- **GIVEN** a manifest item with `href="../../evil.xhtml"`
- **WHEN** the EPUB is imported
- **THEN** import fails with an error naming the href and no file is written outside the output folder

#### Scenario: Zip bomb

- **GIVEN** an archive whose entries expand to more than 512 MB
- **WHEN** it is imported
- **THEN** import fails before extracting with "… is too large to import" and nothing is written

#### Scenario: Existing docs are not overwritten

- **GIVEN** an output folder that already contains files
- **WHEN** `booksmith import --source book.epub --output docs` runs without `--force`
- **THEN** it exits 1 with an error and the folder is unchanged

### Requirement: Metadata is preserved

Import SHALL write title, creators, language, description, publisher, date, identifiers, subjects
and cover image to `book.json`. Each content file SHALL carry front matter with its title and its
source href.

#### Scenario: Cover and identifiers

- **GIVEN** an EPUB with an ISBN identifier and a cover image declared in the manifest
- **WHEN** it is imported
- **THEN** `book.json` contains the ISBN and a `cover` path that exists in the output folder

### Requirement: Round trip

An imported folder SHALL load with the Booksmith folder loader without errors, and re-exporting it
SHALL produce a valid EPUB with the same TOC titles in the same order.

#### Scenario: Import then export

- **GIVEN** the `spec/fixtures/extract/minimal.epub` fixture
- **WHEN** it is imported, loaded and exported again
- **THEN** the new EPUB passes epubcheck with 0 errors and its TOC titles match the original's in order

### Requirement: Publisher styles on request

Import SHALL keep the EPUB's stylesheets under `assets/` in every case, and with `--styles` SHALL
list them in `book.json` as `config.styles`, in manifest order, so the exports use them. Without
`--styles` the import SHALL NOT write `config.styles`.

#### Scenario: Import with styles

- **GIVEN** an EPUB whose manifest lists `Styles/main.css`
- **WHEN** it is imported with `--styles`
- **THEN** `book.json` has `config.styles` equal to `["assets/Styles/main.css"]`

#### Scenario: Import without styles

- **GIVEN** the same EPUB
- **WHEN** it is imported without `--styles`
- **THEN** `assets/Styles/main.css` is written and `book.json` has no `config.styles`
