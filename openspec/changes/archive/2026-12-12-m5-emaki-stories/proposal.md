# M5 — Emaki: horizontal picture-scroll stories

## Why

Emaki (絵巻, illustrated handscrolls) tell a story as one continuous horizontal scroll
of pictures and text. The same Markdown + SVG sources can drive an interactive
storytelling layout. That suits illustrated stories, onboarding narratives, or a
walkthrough of a system flow.

## What changes

- A page with front matter `layout: emaki` is rendered as a horizontal scroll of
  **scenes**. A scene is delimited by a `:::scene{#id}` container directive
  (`remark-directive`; see design.md for the exact syntax) with attributes `id`, `bg` (SVG/image), `width` (viewport
  multiples, default 1), and optional `transition` (`fade|parallax|none`).
- Within a scene: Markdown text blocks plus positioned layers
  (`:::layer{x=.6 y=.2 depth=.5}`) for parallax. The scene's SVG can use
  `data-reveal` on elements to animate them in as the scene scrolls into view
  (scroll-driven CSS animations, with a JS IntersectionObserver fallback).
- **Interactivity (optional)**: `:::choice` blocks render buttons that jump to a scene
  id, giving branching stories. A `[[scene-id]]` link jumps along the scroll.
- Navigation: wheel/trackpad scroll maps to horizontal movement, ←/→ and PageUp/PageDown
  step one scene, a minimap strip shows scene thumbnails, and the URL hash holds the
  current scene. `prefers-reduced-motion` turns off animation and parallax.
- **EPUB fallback**: each scene becomes one fixed-layout or reflowable page in order.
  Choices become ordinary links to scene anchors.
- Annotations (M3) and chat edits (M4) work on emaki pages unchanged. Scene ids extend
  the anchor scope.

## Impact

- Capabilities: `emaki` (ADDED), `render-pipeline` (ADDED: directives on emaki pages)
- New dep: `remark-directive` 4.0.0 (pinned)
- Sample: `examples/emaki-story/` (original story + SVG art made for this repo)

## Success measure

The sample renders in the site and in EPUB (epubcheck 0 errors); every scene is reachable
by keyboard alone; with reduced motion, no animations run; 60 fps scroll on a 10-scene
story in Chrome performance profile on a mid-range laptop.
