## ADDED Requirements

### Requirement: Saving keeps the rest of book.json

Saving a book whose metadata changed SHALL rewrite only `metadata` (and `id`) in `book.json` and
keep every other key that was read, such as `config`.

#### Scenario: Metadata edit keeps config

- **GIVEN** a book whose `book.json` has `config.styles`
- **WHEN** its title is changed and the book is saved in place
- **THEN** `book.json` has the new title and the same `config.styles`
