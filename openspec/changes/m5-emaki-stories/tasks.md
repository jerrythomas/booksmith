# M5 tasks

- [x] 1 Spec + impl `remark-directive` in the render pipeline (scene, layer, choice) → semantic HAST (`<section class="scene" data-scene-id>`)
- [x] 2 Spec + impl emaki page shell for site: horizontal track, scene sizing by `width`
- [x] 3 Viewer: wheel→horizontal mapping, keyboard stepping, hash sync, minimap
- [x] 4 Viewer: `data-reveal` scroll-driven animations + reduced-motion guard
- [x] 5 Spec + impl choices / `[[scene-id]]` jumps (rendering landed in 1, gliding in 3; tests here)
- [x] 6 Spec + impl EPUB fallback (one page per scene; choices → links); epubcheck (fixture: 0 errors)
- [x] 7 Sample story in `examples/emaki-story/`; Playwright keyboard walk-through
      (`e2e/emaki-example.e2e.js`: all ten scenes there and back by keyboard, the bridge choice by
      Tab + Enter, reduced motion, no console errors)

## Success measure (checked 2026-12-12)

- Site and EPUB: the sample builds and serves; its EPUB passes epubcheck with 0 errors and
  0 warnings (`spec/formats/epub/epubcheck.spec.js`), one page per scene
- Keyboard: every scene reachable with ← → / PageUp PageDown, choices with Tab + Enter
- Reduced motion: no `data-reveal` element hidden, `document.getAnimations()` empty
- 60 fps: frame intervals while gliding through all ten scenes and wheel-scrolling back, headless
  Chromium at 1366×768 on this machine: 60.0 fps average, p99 16.8 ms, 0 frames over 20 ms;
  with 4× CPU throttling (standing in for a mid-range laptop) 59.8 fps, p99 16.8 ms, 2 of 668
  frames over 20 ms
