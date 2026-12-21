## Context

- `parseLocaleNumber(value, language)` (`ManualFarmModalForm.ts:251-262`): Spanish `1.234,5`, English `1,234.5`. Used by `positiveNumber` for the production quantity and a point's area (`ManualFarmModalForm.ts:353-363`), for custom numbers (`ManualFarmModalForm.ts:403-407`), and for the point circle's radius (`apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx:168`).
- `formatLocaleNumber` (`ManualFarmModalForm.ts:264-265`) writes a stored number with a comma in Spanish for edit mode (`rowToValues`, `ManualFarmModalForm.ts:268-299`).
- Custom values are validated with `readCustomValue` (`ManualFarmModalForm.ts:393`); after the previous change its number rule is the file rule only, so `3,5` would be `invalid` there.
- The coordinates input already reads a comma or a point as the decimal separator (`CoordinatesInput.tsx:121-126`).
- Form message `manualFarm` `…number` (`locales/es/manualFarm.json:110`, `locales/en/manualFarm.json:110`).
- Template examples: `common:uploadTemplate:examples:*` read by `apps/web/src/utils/uploadTemplate.ts:52` and by the results export (`apps/web/src/utils/resultsExport.ts:77`); hints `common:uploadTemplate:hints:*` (`uploadTemplate.ts:84`). The generated template's rows 1–3 must equal the static fixtures (`apps/web/src/utils/uploadTemplate.test.ts:88-104`), and so must the export's (`apps/web/src/utils/resultsExport.test.ts:324-340`). `apps/web/scripts/generate-upload-examples.py` derives the option-3 templates and the examples from the main fixtures ("Run it after changing the main templates", lines 1-29).

## Decisions

1. **`parseFormNumber(value: string): number | null`** replaces `parseLocaleNumber` (same file, exported, no language): remove whitespace; if the text has no `.` and exactly one `,`, replace that `,` with `.`; then it must match `NUMBER_FORMAT` (imported from `@/utils/fieldValues`); return `Number(text.replace(/,/g, ""))`, else `null`. So `3.5`→3.5, `3,5`→3.5, `1,234.5`→1234.5, `1,234,567`→1234567, `1,200`→1.2, `1.200`→1.2, `1.234,5`→null, `abc`→null.
2. **Callers.** `positiveNumber`, `ManualFarmModal.tsx:168` and custom numbers use `parseFormNumber`. A custom `number` field is validated with `parseFormNumber` (null → the `number` error), not with `readCustomValue`, and sent as the number; other types keep `readCustomValue`. `language` is dropped from these calls; keep it where the file still needs it for anything else.
3. **Edit mode.** `formatLocaleNumber` is removed; `rowToValues` writes numbers with `String(value)` (`2.5` in every language).
4. **Form message.** es `Escribe un número, por ejemplo 1200.5`; en `Enter a number, e.g. 1200.5`.
5. **Template text.** `common.json` `uploadTemplate.examples.productionQuantity`: es `Decimales con punto\n48.5`, en `Decimal point\n48.5`; `examples.area`: es `Decimales con punto\n5.57`, en `Decimal point\n5.57` (the same "format, then example" layout as the date example, `common.json:409`). `hints.number`: es `Número (decimales con punto: 1.5)`, en `Number (decimal point: 1.5)`.
6. **Fixtures.** Update the two cells of row 3 (production quantity and area) in `src/test/fixtures/upload-templates/m1-upload-file-template-{es,en}.xlsx` with openpyxl, keeping each cell's style; then run `uv run --directory apps/api python -I ../web/scripts/generate-upload-examples.py` from the repo root and keep only the files it changes. No other cell changes.

### Rejected alternatives

- **Point only in the form** or **a text keypad**: rejected by the user; a Spanish iPhone's decimal keypad has no point.
- **Language-dependent form rule** (today's): two conventions, the problem this batch removes.

## API contract / data shape / cross-stack wiring

N/A: the form sends numbers as JSON numbers, as today; no route or model change.

## Hazards (per touched file)

- `ManualFarmModalForm.ts`: the form must validate as the template's rows are validated (`manual-farm-entry` "A farm can be added manually"); the comma exception is a declared difference, scoped to typed values.
- `ManualFarmModal.tsx`: the point's circle previews 4 ha until it has a readable area (`manual-farm-entry` "A point's circle previews 4 ha until it has an area").
- `locales/{es,en}/*.json`: parity test (`src/locales/locales.test.ts`).
- Template fixtures: binary Excel; the reader drops the example row by position (#275), so the new text there is never read as data. A style lost on edit shows in `excelTemplates.test.ts` / `uploadTemplate.test.ts`.
- `scripts/generate-upload-examples.py`: deterministic output (lines 28-29); its examples must still upload without errors (`apps/api/tests/modules/farms/test_upload_examples.py`, `src/utils/uploadExamples.test.ts`).

## Risks / Trade-offs

- In the form `1,200` is 1.2, in a file it is 1200 (accepted by the user for the phone keypad).
- The results Excel's row 3 now carries the format note; that row is the template's example row, which the upload skips.

## Signal tracing

N/A: no new marker or state.
