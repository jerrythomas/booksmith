# emaki — delta

## ADDED Requirements

### Requirement: Stories from JSON

A page whose front matter names a JSON story (`emaki: story.json`) SHALL be rendered as an emaki
story from that file's scenes, layers, choices and charts, exactly as the equivalent directives
would be. A story that does not match the published schema SHALL produce warnings naming the
problem and SHALL NOT break the build.

#### Scenario: JSON twin of a directive story

- **GIVEN** a directive story and a JSON story with the same scenes, text, layers and choices
- **WHEN** both are rendered
- **THEN** they produce the same scenes in the same order with the same text, layers, choices and links

#### Scenario: Invalid story

- **GIVEN** a JSON story whose layer has `x: 3`
- **WHEN** the book is built
- **THEN** a warning names `scenes[0].layers[0].x` and the build succeeds

### Requirement: Charts in scenes

A chart in a scene or layer SHALL be drawn as in any page and SHALL build up as its scene appears,
its marks revealed in order; with reduced motion it SHALL be shown complete.

#### Scenario: Chart scene

- **GIVEN** a scene holding a bar chart of four rows
- **WHEN** the story is rendered
- **THEN** the scene contains the chart with four bars marked to reveal in steps 0 to 3
