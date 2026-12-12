## 1. Assets under assets/

- [ ] 1.1 Failing specs: `assetPath` returns `assets/…`; an imported book writes its images and cover under `assets/` and its pages reference them; verify: `bun run test:ci spec/formats/epub`
- [ ] 1.2 Prefix `assetPath` with `assets/` and update the affected expectations; verify: epub specs green

## 2. Fallback page heading

- [ ] 2.1 Failing shell specs: a page with no `h1` shows its title as the one `h1`, outside the article; a page with an `h1` gets no extra one; verify: `bun run test:ci spec/viewer`
- [ ] 2.2 Render the fallback heading in `Shell.svelte`, rebuild the viewer bundle; verify: viewer specs and Playwright e2e green

## 3. Verification

- [ ] 3.1 Re-import the real-library books, serve and re-run the browser check: no page without an `h1`, images load, no new failures; verify: checker output
- [ ] 3.2 Update README / docs that describe the imported layout; verify: `bun run test:ci` (docs spec) green
