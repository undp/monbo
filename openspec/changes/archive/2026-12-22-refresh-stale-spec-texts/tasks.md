**No runtime surface (this change only):** every path it writes is under `openspec/`. The
done-conditions below are verified by reading and by the `openspec` CLI; the batch's automated
tests come from `refuse-invalid-raster-filename-in-images` and `drop-legacy-analyze-fallback`.

## 1. Check the delta specs

Globs: openspec/changes/refresh-stale-spec-texts/**

- [x] 1.1 Each `MODIFIED` block in `specs/interface-style/spec.md` and
  `specs/analysis-flow-stages/spec.md` equals the live requirement except for the words listed in
  `proposal.md` (diff it against `openspec/specs/<capability>/spec.md`).
- [x] 1.2 `openspec validate refresh-stale-spec-texts --strict` passes.

## 2. Archive and verify

Globs: openspec/specs/interface-style/spec.md, openspec/specs/analysis-flow-stages/spec.md, openspec/specs/results-data-table/spec.md, openspec/changes/archive/**

- [x] 2.1 `openspec archive refresh-stale-spec-texts -y` succeeds without `--skip-specs` or
  `--no-validate`.
- [x] 2.2 `grep -rn "Sin realizar · opcional\|Sorting from the menu\|Column menus sort and filter" openspec/specs`
  finds nothing, and `grep -rn "Datos analizados correctamente" openspec/specs` finds nothing
  describing the validation notice.
