## Why

Audit item MB-05 asks for six text sizes (12, 14, 16, 20, 28, 42), and the user applies it to
documentation too. This change sweeps the report page (stage 3, its in-browser UI, not the PDF) and
the methodology page (`/documentation`). Between them they still use 11, 12.5, 13, 13.5, 14.5, 15,
19, 24, 26, 30, 38 and 56.

## What Changes

- Every size literal under `components/page/reportGeneration/` and `components/page/documentation/`
  is on the scale. That includes the `font:` shorthands of the layer table and the responsive
  headings. The batch's rounding rule applies (`ux2-06` design.md, Decision 1).
- The preview panel's empty-state illustration (`DescriptionOutlinedIcon`, 56 px) is sized by
  `width` and `height`.
- The guard test's `SWEPT_PATHS` gains both paths.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-style`: adds "The report page and the methodology page are on the type scale".

## Impact

- Web only: 11 components and the guard test. No API, contract, i18n or dependency change.
- The methodology page's title becomes 28 px on phones and 42 px from md up (today 30/38). Its
  section headings become 28 px at every width (today 24/28).

## Non-goals

- **The PDF report** (`utils/report/**`, including `utils/report/styles.ts` with 48, 18, 11, 10, 9 and
  8 pt). react-pdf draws the report on A4 in points with its own scale. Its pagination and layout are
  the audit evidence a producer hands over, and they must not move with a web styling change. The
  auditor did not test the download either.
- The report page's footer and download (MB-45, `ux2-05`) and the country name in the PDF (MB-46,
  `ux2-21`).
- The admin (`ux2-11`).
