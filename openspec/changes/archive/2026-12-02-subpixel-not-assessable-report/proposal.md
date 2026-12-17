## Why

The PDF report is where a farm smaller than one pixel does the most damage today: its sheet prints
the area with two decimals in hectares (`apps/web/src/utils/report/sections.tsx:374-378`), so a
40 m² farm reads "0,00 ha", and with a ratio of 0 its verdict reads "Sin pérdida detectada"
(`sections.tsx:503-512`, `apps/web/src/utils/plotVerdict.ts:39-48`). That is case F07 of the source
document of undp/monbo#192 (adjustment A12), and the acceptance criterion of EUDR-6 (undp/monbo#198):
F07 shows "No evaluable a 30 m" and never "Sin pérdida detectada". The first change of this batch
(`subpixel-not-assessable-classification`) already classifies such a result as `unknown` with the
label "No evaluable a N m"; the report still classifies without the farm's scale.

## What Changes

- The farm sheet and the map pages classify each layer with the farm's area and the layer's pixel
  size: a not-assessable layer shows "No EVALUABLE A 30 M" as its chip, no finding, and a note
  suggesting verification with higher-resolution imagery.
- The plot verdict (EUDR-5) knows which of its layers are not assessable:
  - when its only missing data is not-assessable layers, its chip reads "No evaluable" / "Not
    assessable" (class `unknown`, never "Sin pérdida detectada");
  - its sentence names those layers and their pixel size and suggests verifying with
    higher-resolution imagery, also when another layer is flagged or has no data.
- The farm's area on the sheet reads in m² up to 5 000 m², as in stage 2, so F07 reads "40 m²", not
  "0,00 ha".
- The methodology page explains the rule in one paragraph.
- The `/documentation` calculation section adds the rule in one sentence, within its 1 400-word cap.
- New `reportGeneration` keys in a block of their own (`subPixel`), in `es` and `en`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `category-report`: the report marks a farm smaller than a pixel as not assessable.
- `methodology-documentation`: the calculation section explains when a farm is not assessable.

## Non-goals

- No change to the existing `plotVerdict` keys or wording of EUDR-5 (new keys only).
- No change to which map pages exist: a not-assessable layer still has its map page (its ratio is
  not `null`, `category-report` "Map pages per layer with a result").
- No change to the API or to `docs/` (the documenter's).

## Impact

- `apps/web/src/utils/report/sections.tsx`, `apps/web/src/utils/plotVerdict.ts`, the
  `reportGeneration` locales, the `calculation.md` documentation in `es` and `en`, and their tests.
