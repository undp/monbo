> **Sin superficie de runtime:** this change only touches `openspec/**` (the delta spec and its sync into `openspec/specs/upload-fields/spec.md`). Done-conditions are checked by reading.

## 1. Spec

Files: openspec/changes/list-out-of-range-parse-refusal-codes/specs/upload-fields/spec.md, openspec/specs/upload-fields/spec.md

- [x] 1.1 The delta's requirement lists `production_quantity_out_of_range` and `area_out_of_range` with `farmId`, `value`, and no longer says "exactly what it refused before". Done when `openspec validate list-out-of-range-parse-refusal-codes --strict` passes and, after the archive, `openspec/specs/upload-fields/spec.md` names both codes in that requirement.
