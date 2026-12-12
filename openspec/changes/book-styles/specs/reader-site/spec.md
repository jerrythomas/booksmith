## ADDED Requirements

### Requirement: Book stylesheets style the content only

When `config.styles` lists stylesheets, the site build SHALL write one generated stylesheet that
every page links after the viewer's, in which every rule is confined to the page's article:
`html`, `body` and `:root` rules SHALL apply to the article itself, relative `url()`s SHALL be
resolved against their stylesheet into site paths, and remote URLs and `@import` rules SHALL be
dropped. Listed paths that are not stylesheets inside the book SHALL be skipped with a warning.

#### Scenario: Body font reaches the text, not the chrome

- **GIVEN** a listed stylesheet with `body { font-family: "Book Serif" }` and `p { text-indent: 1em }`
- **WHEN** the site is built
- **THEN** the article's text uses "Book Serif" and its paragraphs are indented
- **AND** the header, table of contents and outline keep the viewer's styles

#### Scenario: Fonts resolve, remote loads are dropped

- **GIVEN** `assets/Styles/main.css` with `src: url(../Fonts/a.ttf)` and `url(https://example.com/x.png)`
- **WHEN** the site is built
- **THEN** the generated stylesheet refers to `/assets/Fonts/a.ttf` and not to `example.com`

#### Scenario: No styles listed

- **GIVEN** a book without `config.styles`
- **WHEN** the site is built
- **THEN** pages link only the viewer's stylesheet
