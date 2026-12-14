# Checkpoint

**Slice:** test speed and CI upkeep, branch `chore/test-speed-and-ci` (M7–M9 merged and archived;
PR #19 merged)

## Done

- README spec reads `booksmith --help` once (was one CLI process per command, ~9 s → ~1.8 s)
- Re-anchoring corpus renders each edited page once (was once per annotation)
- Full suite 806/806, three runs in a row with no timeouts; lint at baseline (0 errors, 8 warnings)
- CI: checkout v7.0.1 and setup-node v7.1.0 pinned by SHA (as in publish.yml); Node 24 (20 is EOL)
- Rokkit issues raised: heatmap scale sensei-hq/rokkit#229, facet baseline sensei-hq/rokkit#230

## Next

```
git push -u origin chore/test-speed-and-ci && gh pr create --base develop   # merge on green
```

## Open questions

- Apple Books itself not checked (WebKit stand-in passes); a manual look is the author's
- When Rokkit fixes #229/#230: drop the heatmap label note and Booksmith's own facet drawing

## Known broken

None.
