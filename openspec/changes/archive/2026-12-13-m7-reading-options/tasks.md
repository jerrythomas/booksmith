# M7 tasks

- [x] 1 Spec + impl `src/formats/site/reading.js` (shared by viewer and builder): settings model, validation, persistence, book defaults (`config.reading` passed to the page), migration from `booksmith-theme`
- [x] 2 Spec + impl pre-paint: theme.js applies the stored settings as `<html>` attributes before first paint
- [x] 3 Spec + impl sepia Rokkit skin, light/sepia/dark switching, contrast check in all three themes
- [x] 4 Spec + impl reading panel (`viewer/Reading.svelte`, Rokkit Toggles) replacing the Dark mode button; keyboard and screen-reader accessible
- [x] 5 Spec + impl readable text: size, measure, face variables; heading colour; figures not split
- [x] 6 Spec + impl paged layouts (`viewer/pages.js`): one page and spread, keys, edge clicks, buttons, indicator, chapter boundaries, resize, reduced motion
- [x] 7 Spec + impl deep links, search results and outline in paged layouts
- [x] 8 Spec + impl contents: wrapping, current page marked and scrolled into view, drawer in paged layouts
- [x] 9 Docs (README, CHANGELOG) and success measure recorded (first-frame screenshot, keyboard walk, contrast, reduced motion)

## Success measure (checked 2026-12-13)

- Settings survive a reload and apply before first paint: with the viewer script blocked, a stored
  sepia / largest / serif choice gives the same paper colour, size and face as the live page
  (`e2e/reading.settings.e2e.js` "first paint"); every setting persists across pages
- Two pages at 1440 × 900: two pages side by side, every page of a chapter reached by keyboard
  alone (`e2e/pages.e2e.js`); falls back to one page at 820 px
- Deep links, outline links and search results open on the page holding their heading
- Reduced motion: a page turn lands at once (no glide)
- Contrast (from the shipped CSS): ink, body text and links ≥ 4.5:1 and secondary text ≥ 3:1 on
  the page in light, sepia and dark (`spec/viewer/themes.spec.js`)
- Along the way the entry budget test was made to count chunks the entry imports statically, and
  search and the lightbox moved out of the entry: 123 KB loaded before the page comes alive
