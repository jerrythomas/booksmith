## ADDED Requirements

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
