# reader-site — delta

## ADDED Requirements

### Requirement: Reading settings

The reading site SHALL offer theme (light, sepia, dark), layout (scroll, one page, two pages),
text size (five steps), line width (narrow, medium, wide) and face (serif, sans) settings. Choices
SHALL be remembered per reader and applied before the page first paints. A book MAY set default
settings in `book.json` (`config.reading`); a reader's own choices SHALL take precedence.

#### Scenario: Sepia survives a reload

- **GIVEN** a reader chooses the sepia theme and the largest text size
- **WHEN** they reload or open another page
- **THEN** the page paints in sepia at that size from the first frame

#### Scenario: Book default face

- **GIVEN** `book.json` sets `config.reading.face` to `serif` and the reader has chosen nothing
- **WHEN** a page is opened
- **THEN** the text is set in the serif face

### Requirement: Paged layouts

In the one-page and two-page layouts the chapter SHALL be shown as pages that turn with ← →,
PageUp/PageDown, Space, clicks on the page edges and on-screen buttons, with the current page
number and page count shown. Two pages SHALL show two pages side by side where the screen is wide
enough and one page otherwise. A link to an element on the page SHALL turn to the page holding
it. With reduced motion, page turns SHALL not animate.

#### Scenario: Turning pages in a spread

- **GIVEN** the two-page layout at 1440 × 900 on a long chapter
- **WHEN** the reader presses → twice
- **THEN** pages 5 and 6 are shown and the indicator reads "Pages 5–6 of N"

#### Scenario: Deep link in a paged layout

- **GIVEN** the one-page layout
- **WHEN** the reader opens a link to a heading in the middle of the chapter
- **THEN** the page holding that heading is shown

#### Scenario: Past the last page

- **GIVEN** the last page of a chapter in a paged layout
- **WHEN** the reader presses →
- **THEN** the next chapter opens at its first page

### Requirement: Readable contents

The table of contents SHALL wrap long titles, mark the current page by colour and position as
well as weight, and scroll the current page into view. In paged layouts the contents SHALL open
from a header button as a dialog instead of a side column.

#### Scenario: Current chapter in a long book

- **GIVEN** a book with sixty chapters and the reader on chapter 48
- **WHEN** the page opens
- **THEN** chapter 48 is visible in the contents list and marked as the current page
