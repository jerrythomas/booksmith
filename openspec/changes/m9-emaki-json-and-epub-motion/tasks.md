# M9 tasks

- [x] 1 Spec + impl JSON stories: schema file, validator with path-named warnings, expansion to directive Markdown inside the renderer (site, EPUB, links, search, validate)
- [x] 2 Spec + impl charts in scenes and layers (directive and JSON); chart marks revealed in steps on emaki pages; sanitiser allows `data-reveal-step`; site CSS staggers steps
- [x] 3 Spec + impl EPUB motion: generated `_booksmith/emaki.css` linked from emaki pages; reveals, fades, layers on page open; reduced-motion guard; static scene layout; epubcheck
- [x] 4 JSON twin fixture (identity test), `examples/data-story/`, WebKit motion check, docs, success measure

## Success measure (checked 2026-12-13)

- The JSON twin of the directive story fixture renders byte-for-byte the same article HTML and
  scene list (`spec/render/emaki-json.spec.js`); JSON stories get the story layout on the site and
  scene pages in the EPUB
- `examples/data-story` (five scenes, three charts, one in a layer) validates with no warnings; its
  EPUB passes epubcheck with 0 errors and contains no script
- Motion in WebKit (Apple Books' engine), on the packaged XHTML: a chart scene runs more than ten
  animations when its page opens and then rests with every element fully shown; with reduced
  motion it runs none and shows everything at once (`e2e/epub-motion.e2e.js`, CI now installs
  WebKit)
- Not checked: Apple Books itself (a manual check the author can make by opening
  `examples/data-story` exported as EPUB in Books)
- Found and fixed along the way: pie slices carry `role="presentation"`, so they are recognised as
  series marks; a README with a front matter title but no heading now names the book
