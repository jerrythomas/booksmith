## ADDED Requirements

### Requirement: Every page has a title heading

The reading site SHALL show the page's title as its top-level heading when the rendered page
has no `h1` of its own, and SHALL NOT add one when it does. The added heading SHALL sit outside
the article, so annotation anchors into the article's text do not move.

#### Scenario: Page whose chapter title is an image

- **GIVEN** a page titled "Chapter One" whose content starts with an image and has no `h1`
- **WHEN** the site is built
- **THEN** the page shows one `h1` reading "Chapter One", before the article

#### Scenario: Page with its own heading

- **GIVEN** a page whose content starts with `# Architecture`
- **WHEN** the site is built
- **THEN** the page has exactly one `h1`, the one from its content
