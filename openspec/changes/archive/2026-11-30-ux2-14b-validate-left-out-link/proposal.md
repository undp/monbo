## Why

The UX audit of 2026-11-29 (MB-33) found that the stage 2 layers page says which polygons the valid
subset leaves out, for example "F05, F06, F10 quedan fuera porque no pasaron la validación", but
offers nothing to do about it. The user can't tell that those polygons can still be validated
manually in stage 1.

## What Changes

- `SubsetBanner` adds a "Validarlos ahora" link right after the left-out sentence. The link shows only
  while the sentence does: the "Solo los válidos" subset, with at least one polygon left out.
- The link opens the stage 1 results on their inconsistent tab: `/polygons-validation?status=inconsistent`,
  localized. There the polygons can be validated manually, or removed.
- New texts: es "Validarlos ahora" / "Validarlo ahora" (by count), en "Validate them now" / "Validate it
  now".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: a new requirement, so the polygons the subset leaves out can be validated
  from the banner.

## Non-goals

- Validating from stage 2 itself, or changing the subset choice ("Solo los válidos" / "Todos").
- The stage 1 review modals (`ux2-13`, `ux2-14`).

## Impact

- Web only: `territorialAnalysis/SubsetBanner.tsx`, a new `SubsetBanner.test.tsx` and
  `locales/{es,en}/territorialAnalysis.json`.
