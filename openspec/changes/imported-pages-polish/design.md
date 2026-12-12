# Design

## Assets under `assets/`

`assetPath(archivePath, opfDir)` is the one place an asset's book path is decided: the asset
list, the archive-path → book-path map used for image references, and the cover in
`readMetadata` all read it. Prefixing its result with `assets/` moves every asset, and the
references follow without further changes. Assets that lie outside the package folder keep
their archive path below `assets/` as before. The path containment check in `importEpub` already
covers every written file.

Stylesheets and fonts are moved too rather than dropped: the site and EPUB export do not use
them today, but dropping files from the source package is a separate decision.

## Fallback page heading

`Shell.svelte` already receives the page's `headings` (from the render pipeline) and its
`page.title`. When no heading has depth 1, it renders `<h1>{page.title}</h1>` in a `prose`
header just above the `<article>`. Keeping it outside the article matters: review annotations
store offsets into the article's text, and the chat and annotator read the article element.
The table of contents, outline and search index are unchanged: they already use the page
title or the page's own headings.
