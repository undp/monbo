## Why

The audit found the drawing modal's form hard to complete (MB-19, MB-21, MB-22): "Agregar" is
disabled without saying everything that is missing and the footer never changes while the user
fills the form; "Cerrar polígono" doesn't say how many vertices it needs; the quantity accepts any
text and the unit and crop are free text, so the same unit and crop arrive spelled many ways; and
the date's label floats above its field while the others sit inside theirs.

## What Changes

- The footer lists, live, what is still missing to add the farm: the drawing (as today) and the
  mandatory fields left empty. "Agregar" stays disabled only without a finished drawing, as today,
  and points to the footer (MB-19).
- "Cerrar polígono" has a tooltip with the minimum and the current count ("Un polígono necesita al
  menos 3 vértices (2 de 3)") (MB-19).
- Quantity accepts only digits and decimal separators (MB-21).
- Unit is a list: kg, t, qq, and "Otra" with a free-text field (MB-21).
- Crop type suggests the EUDR commodities (cacao, café, palma aceitera, soya, caucho, madera,
  ganado) and still accepts any text (MB-21).
- Every field's label sits above it, as the date's does (MB-22).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `manual-farm-entry`: "A farm can be added manually" (structured production fields, live list
  of what's missing, one label style).

## Impact

- Web only: `components/page/uploadData/manualFarm/` (`ManualFarmModal.tsx`,
  `ManualFarmFields.tsx`, `ManualFarmModalForm.ts`, `DrawingToolbar.tsx`), their tests and
  `locales/{es,en}/manualFarm.json`.
- The saved row keeps its shape: the unit and the crop are still strings, and the quantity is
  still parsed as today.

## Non-goals

- The Excel template and the geo files: their unit and crop stay free text (settled with the user).
- Validating that the crop is an EUDR commodity.
- The map's framing and the other farms' outlines (MB-20): `ux2-23-upload-page-polish`.
