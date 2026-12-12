## MODIFIED Requirements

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
