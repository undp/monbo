## Why

`monbo-look-for-excel-files` painted row 1 blue over the mandatory columns and a light tint over the others. Opened in Excel, the row looks broken into pieces, and the user asked for one color. The same look at the file showed a header cut by its neighbor ("Unidad cantidad producción") and the example dates aligned to the right, unlike the rest of the row.

## What Changes

- Row 1 is Monbo's blue over every column, in the templates, the examples and the downloads. "OBLIGATORIO" / "MANDATORY" alone says which columns are mandatory.
- The templates' headers wrap, so a long one shows whole.
- The example dates align to the left, like the other examples.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-style`: row 1's color and the headers' wrapping in "Monbo's Excel files share one look".

## Impact

Web only: `utils/excelLook.ts`, `utils/uploadTemplate.ts`, `utils/excel.ts` and their tests. No cell's value changes, so the reader is untouched.
