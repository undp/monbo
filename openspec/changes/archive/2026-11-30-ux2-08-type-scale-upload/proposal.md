## Why

Audit item MB-05 asks for six text sizes (12, 14, 16, 20, 28, 42), and the user applies it to the
whole app. `ux2-06` and `ux2-07` sweep the flow's shell, the start page and the shared components.
This change sweeps the upload step that stages 1 and 2 share: the method cards, the how-to steps,
the draw area, the geo-file help and the manual drawing modal.

## What Changes

- Every size literal under `components/page/uploadData/` (`manualFarm/` included) is on the scale.
  The batch's rounding rule applies (`ux2-06` design.md, Decision 1).
- The guard test's `SWEPT_PATHS` gains `components/page/uploadData`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-style`: adds "The upload step is on the type scale".

## Impact

- Web only: 10 components and the guard test. No API, contract, i18n or dependency change.

## Non-goals

- The PDF report (`utils/report/**`): react-pdf's own A4 point scale, and its pagination is audit
  evidence.
- The upload items of the audit (MB-15 to MB-23, MB-34): `ux2-19` and `ux2-20`. This change edits
  sizes only.
- Other areas (`ux2-09` … `ux2-11`).
