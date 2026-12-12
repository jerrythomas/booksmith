## ADDED Requirements

### Requirement: Book stylesheets are linked

When `config.styles` lists stylesheets, every XHTML page SHALL link each of them, in order, by a
path relative to that page. Without `config.styles` pages SHALL link no stylesheet.

#### Scenario: Page in a folder

- **GIVEN** `config.styles` is `["assets/Styles/main.css"]` and a page `02-part/01-one.md`
- **WHEN** the EPUB is built
- **THEN** that page's head links `../assets/Styles/main.css`
