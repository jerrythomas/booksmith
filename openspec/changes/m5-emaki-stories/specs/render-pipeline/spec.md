# render-pipeline — delta

## ADDED Requirements

### Requirement: Story directives on emaki pages

The renderer SHALL parse `scene`, `layer` and `choice` container directives only on pages whose
front matter sets `layout: emaki`, and SHALL render them as sanitised semantic HTML
(`<section class="emaki-scene" id>`, `div.emaki-layer`, `div.emaki-choice`). On other pages,
directive syntax SHALL stay plain text.

#### Scenario: Scene on an emaki page

- **GIVEN** an emaki page with `:::scene{#dawn bg=dawn.svg}`
- **WHEN** it is rendered for the site
- **THEN** the page has `<section class="emaki-scene" id="dawn">` whose background is the
  sanitised, inlined `dawn.svg`, and the renderer lists the scene

#### Scenario: Directive text on an ordinary page

- **GIVEN** a page without `layout: emaki` containing `:::scene{#dawn}`
- **WHEN** it is rendered
- **THEN** the text is kept as written and no scene is produced
