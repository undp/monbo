## Why

Audit item MB-05 asks for six text sizes (12, 14, 16, 20, 28, 42), and the user applies it to the
admin too. The admin (`/admin`: login, layers, categories, raster upload, usage) is the last area
off the scale after `ux2-06` to `ux2-10`. Once it is swept, the guard can cover the whole web source
instead of a list of paths, so a new screen can't drift off the scale unnoticed.

## What Changes

- Every size literal under `components/page/admin/` is on the scale. The batch's rounding rule
  applies (`ux2-06` design.md, Decision 1).
- The guard test (`apps/web/src/config/typeScale.test.ts`) scans all of `apps/web/src`, except
  `utils/report` (the PDF report) and test files. It no longer works from a list of swept paths.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-style`: adds "The admin is on the type scale and the guard covers the whole web".

## Impact

- Web only: 12 admin components and the guard test. No API, contract, i18n or dependency change.
- Visible: the usage dashboard's big number goes 38 → 42; section titles 18 → 20; the raster
  steps' small labels 11 → 12; buttons 15 → 14.

## Non-goals

- The PDF report (`utils/report/**`). react-pdf uses its own A4 point scale, and the PDF's
  pagination is audit evidence that must not move. The guard excludes it by name.
- Any admin behaviour, layout or copy.
- Replacing literals with `FONT_SIZE` tokens (`ux2-06`, Decision 2).
