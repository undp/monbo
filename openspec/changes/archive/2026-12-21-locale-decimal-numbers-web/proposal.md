## Why

The first commits of this PR made the upload readers, the manual form and the template use a decimal point in every page language (archived changes `2026-12-21-dot-decimal-numbers-web-readers` and `2026-12-21-dot-decimal-numbers-manual-and-template`). The user reverted that decision: in Spanish only a comma separates decimals and in English only a point, as before. Two things were wrong before and are fixed here: the template showed `48.5` and `5.57` in the Spanish example row, which taught the wrong format; and a text number in the wrong format for the page (the reported Excel's `3.50` in Spanish) passed the reader and came back from the API as a generic «No se pudieron procesar los datos de las parcelas», without saying why.

## What Changes

- The readers (Excel and geo files) and the manual form read text numbers in the page language's format again (`3,50` / `1.234,5` in Spanish, `3.50` / `1,234.5` in English); the ambiguity check for `1.200` / `1,200` comes back as it was.
- New: in the production quantity and the area, a text value in the wrong format for the page is an error of its row or feature (until now only custom numbers were checked), and that error, like a custom number's, says how the page's language writes decimals.
- The manual form's number message says how to write decimals: «Escribe los decimales con coma, por ejemplo 1200,5» / "Write decimals with a point, e.g. 1200.5"; edit mode shows numbers in the page's language again.
- The Spanish template's example row says «Decimales con coma» above `48,5` and `5,57`, and a custom number's hint is «Número (decimales con coma: 1,5)». The English template keeps `Decimal point`, `48.5`, `5.57`.
- Fixtures regenerated: the Spanish templates and examples.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: "Text numbers are written with a decimal point" is replaced by "Text numbers follow the page language"; "Ambiguous text numbers are rejected" and "A geo file's mixed column keeps the ambiguity check" come back; the template's example row and the Excel reader's custom-number rule follow the language.
- `manual-farm-entry`: "The form reads decimals with a point or a lone comma" is replaced by "The form reads numbers in the page language".

## Non-goals

- The API: change `locale-decimal-numbers-api`. The coded refusal messages: `parse-refusal-messages-web`.
- How numbers are displayed in tables, the PDF and downloads: unchanged.
- Converting a file written for the other language automatically.

## Impact

- `apps/web/src/utils/fieldValues.ts`, `apps/web/src/utils/excel.ts`, `apps/web/src/utils/geoFile.ts`, `apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts`, `apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx`, `apps/web/src/locales/{es,en}/common.json`, `apps/web/src/locales/{es,en}/manualFarm.json`.
- Fixtures: `apps/web/src/test/fixtures/upload-templates/*-es.xlsx`, `apps/web/src/test/fixtures/upload-examples/es/*.xlsx` (and any `en` one the generator changes).
- Tests beside each file.
