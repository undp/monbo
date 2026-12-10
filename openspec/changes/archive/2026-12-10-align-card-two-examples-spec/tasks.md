> **No runtime surface.** Every path this change writes matches `openspec/**`. There is no behaviour to exercise; done-conditions are checked by reading.

## 1. Archive the spec fix

Files: openspec/specs/farm-upload/spec.md, openspec/changes/align-card-two-examples-spec/**

- [x] 1.1 `openspec validate align-card-two-examples-spec --strict` passes.
- [x] 1.2 `openspec archive align-card-two-examples-spec --yes`; then, reading `openspec/specs/farm-upload/spec.md`: "Each card has example files" says card 2's Shapefile is offered only when it uploads, keeps its two former scenarios and has the new card 2 scenario; "Card 2's examples follow the country's fields" is unchanged.
