## Why

Audit item MB-05 asks for six text sizes (12, 14, 16, 20, 28, 42) across the app. After `ux2-06`
to `ux2-08`, the screens with the most sizes left are the results: the validation results (stage 1)
and the territorial analysis (stage 2: layer selection, results table, summary cards and map view).
Between them they use 10, 11.5, 12.5, 13, 13.5, 14.5, 15, 17, 18, 26, 30 and 64.

## What Changes

- Every size literal under `components/page/polygonsValidation/` and
  `components/page/territorialAnalysis/` is on the scale. The batch's rounding rule applies
  (`ux2-06` design.md, Decision 1).
- The validation results' empty-state illustration (`MomboIcon`, 64 px) is sized by `width` and
  `height` instead of `fontSize`. It is a picture, not text.
- The guard test's `SWEPT_PATHS` gains both paths.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-style`: adds "The results screens are on the type scale".

## Impact

- Web only: 12 components and the guard test. No API, contract, i18n or dependency change.
- Visible: the summary cards' big numbers become 28 px (validation from 26, territorial from 30).
  The resolution and period tags of the layer cards go from 10 to 12 px.

## Non-goals

- The PDF report (`utils/report/**`): react-pdf's own A4 point scale, and its pagination is audit
  evidence.
- The audit's results items: table, map, feedback and badge casing and length (MB-24 to MB-44, MB-36).
  They belong to `ux2-12` to `ux2-17` and `ux2-19`. This change edits sizes only.
- Other areas (`ux2-10`, `ux2-11`).
