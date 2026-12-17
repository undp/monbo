## Why

Audit item MB-05 counted ten text sizes on the start page, from 10 to 42 px, and asked for six. Its
badges are cut. `ux2-06-type-scale-flow-shell` puts the flow's shell on the scale and adds the
app-wide requirement. This change does the same for the start page and the shared components in
`components/reusable/`, which the start page, the flow, the methodology page and the admin all use.

## What Changes

- Every size literal under `components/page/landing/` and `components/reusable/` (the top level and
  `inputs/`) is one of 12, 14, 16, 20, 28 and 42 px. That includes the `font:` shorthands
  `LandingStart.tsx:72` and the hero's responsive headline.
- The hero's lead and the step cards' titles go from 18 to 16 px, not to 20. The start page must
  still fit a 1366×768 screen (design.md, Decision 1).
- The guard test's `SWEPT_PATHS` gains `components/reusable` and `components/page/landing`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-style`: adds "The start page keeps its fit on the type scale", which pins the start
  page's sizes and the 1366×768 fit.

## Impact

- Web only: 9 components and the guard test. No API, contract, i18n or dependency change.
- `CategoryChip` (12.5 → 12) is shared with the methodology page and the admin, so their chips
  shrink by half a pixel too.

## Non-goals

- The PDF report (`utils/report/**`): react-pdf's own A4 point scale, and its pagination is audit
  evidence.
- The start page's content and layout: the chips on cards 1 and 3 (MB-11), the copy (MB-13), the
  test-environment notice (MB-14) and badge casing (MB-36). Those belong to `ux2-18`/`ux2-19`.
- Other areas (`ux2-08` … `ux2-11`).
