# epub-export — delta

## ADDED Requirements

### Requirement: Motion in EPUB emaki pages without scripts

EPUB pages of emaki stories SHALL animate their reveals, fading scenes and layers with CSS only
when the page opens, SHALL show every element at rest in readers without CSS animation or with
reduced motion, and SHALL contain no script.

#### Scenario: Reveals in a WebKit reader

- **GIVEN** an exported emaki story opened in a WebKit-based reader that allows motion
- **WHEN** a scene's page opens
- **THEN** its marked art and chart marks animate in, and with reduced motion nothing animates
