# emaki Specification

## Purpose

TBD - created by archiving change m5-emaki-stories. Update Purpose after archive.

## Requirements

### Requirement: Emaki layout from Markdown

A page with `layout: emaki` SHALL render its `:::scene` blocks as an ordered horizontal
track. Each scene's background and layers SHALL come from the referenced SVG/images.

#### Scenario: Three-scene story

- **GIVEN** a page with `layout: emaki` and scenes `dawn`, `river`, `castle`
- **WHEN** it is opened on the site
- **THEN** the scenes are laid out left-to-right in that order and the URL hash is `#dawn`

### Requirement: Keyboard and scroll navigation

Vertical wheel input SHALL scroll horizontally. ← → / PageUp PageDown SHALL move one
scene. The current scene SHALL be reflected in the URL hash.

#### Scenario: Step forward

- **GIVEN** the reader is on `river`
- **WHEN** they press →
- **THEN** `castle` is centred and the hash is `#castle`

### Requirement: Branching choices

`:::choice` blocks SHALL render as links styled as buttons (so they work without JavaScript and in EPUB) that move the track to the target scene id.

#### Scenario: Choose a path

- **GIVEN** a choice "Cross the bridge → castle"
- **WHEN** it is activated
- **THEN** the track moves to `castle`

### Requirement: Reduced motion

When `prefers-reduced-motion: reduce` is set, parallax and reveal animations SHALL be
disabled and all content SHALL be visible immediately.

#### Scenario: Reduced motion preference

- **GIVEN** the browser reports `prefers-reduced-motion: reduce`
- **WHEN** the story is opened
- **THEN** no `data-reveal` element is hidden or animated, and layers do not move on scroll

### Requirement: EPUB fallback

In EPUB output, each scene SHALL become a page in scene order, and choices SHALL become
links to the scene anchors.

#### Scenario: Story in EPUB

- **GIVEN** a three-scene emaki page with one choice
- **WHEN** the book is exported to EPUB
- **THEN** the spine contains the three scenes in order and the choice is a link to its target scene
