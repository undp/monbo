> **No runtime surface.** Every path this change writes matches `openspec/**`. There is no behaviour to exercise; done-conditions are checked by reading.

## 1. Archive the reconciled specs

Files: openspec/specs/upload-fields/spec.md, openspec/specs/layer-administration/spec.md, openspec/specs/layer-storage/spec.md, openspec/specs/landing-page/spec.md, openspec/specs/farm-upload/spec.md, openspec/specs/results-export/spec.md, openspec/specs/production-period/spec.md, openspec/changes/reconcile-upload-fields-specs/**

- [ ] 1.1 Before archiving, record the scenario count of each of the 10 modified requirements in the main specs (`grep -c` within each block).
- [ ] 1.2 `openspec validate reconcile-upload-fields-specs --strict` passes; `openspec archive reconcile-upload-fields-specs --yes`.
- [ ] 1.3 Reading the main specs: each modified requirement has the new sentence of `proposal.md` and the same scenario count as in 1.1; `grep -n "static template\|static example\|three items\|own copy of the default configuration" openspec/specs/{upload-fields,layer-administration,landing-page,farm-upload,results-export}/spec.md` finds none of the replaced sentences.
