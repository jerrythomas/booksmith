## 1. Assets under assets/

- [x] 1.1 Failing specs: `assetPath` returns `assets/…`; an imported book writes its images and cover under `assets/` and its pages reference them; verify: `bun run test:ci spec/formats/epub`
- [x] 1.2 Prefix `assetPath` with `assets/` and update the affected expectations; verify: epub specs green

## 2. Fallback page heading

- [x] 2.1 Failing shell specs: a page with no `h1` shows its title as the one `h1`, outside the article; a page with an `h1` gets no extra one; verify: `bun run test:ci spec/viewer`
- [x] 2.2 Render the fallback heading in `Shell.svelte`, rebuild the viewer bundle; verify: viewer specs and Playwright e2e green

## 3. Quiet import

- [x] 3.0 Found in the re-import: jsdom printed a stack trace for each stylesheet it could not parse (book01, 10 traces). `parsePage` now uses a silent virtual console; verify: split spec, real-library re-import logs empty

## 4. Verification

- [x] 4.1 Re-import the real-library books, serve and re-run the browser check: no page without an `h1`, images load, no new failures; verify: checker output
- [x] 4.2 Update README / docs that describe the imported layout; verify: `bun run test:ci` (docs spec) green
