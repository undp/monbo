# Tasks — dot-decimal-numbers-manual-and-template

Requires the two earlier changes of the batch applied (`NUMBER_FORMAT` exists in `src/utils/fieldValues.ts`). Run commands from `apps/web` unless noted. Groups 1–2 (form) and 3–4 (template) write disjoint files.

## 1. Fix tripwires of the form (write first, observe red)
Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts

- [x] 1.1 In `ManualFarmModalForm.test.ts`, through `validateManualFarm` (`ManualFarmModalForm.ts:326`) with the page in Spanish (`language: "es"`) and a drawn point, **fix tripwires** observed red with `pnpm exec vitest run src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts` on the pre-change tree:
  - area `"3.5"` → no error and area 3.5 (pre-change in `es`: `"3.5"` is not `1.234,5`-style → error);
  - production quantity `"1,234.5"` → 1234.5 (pre-change in `es`: error);
  - production quantity `"1.234,5"` → the `number` error (pre-change in `es`: 1234.5);
  - `rowToValues` of a point with area 2.5 in `es` → `area: "2.5"` (pre-change `"2,5"`); also update any comma expectation in the "rowToValues with custom values" suite (`ManualFarmModalForm.test.ts:372`).
- [x] 1.2 Same file, **regression guards** with the page in English and in Spanish: production quantity `"3,5"` → 3.5; `"1,200"` → 1.2; a custom `number` field `peso` typed `"2,5"` → `attributes.peso === 2.5`. Minimal mutant (post-change `ManualFarmModalForm.ts`): `--find 'text.replace(",", ".")' --replace 'text'` → red.

## 2. The form's rule
Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx, apps/web/src/locales/es/manualFarm.json, apps/web/src/locales/en/manualFarm.json

- [x] 2.1 `ManualFarmModalForm.ts`: `parseFormNumber` per design.md Decision 1 (the comma swap written as `text = text.replace(",", ".")` so 1.2's mutant applies); remove `parseLocaleNumber` and `formatLocaleNumber`; callers per Decisions 2–3.
- [x] 2.2 `ManualFarmModal.tsx:168`: `parseFormNumber(form.values.area.trim())`.
- [x] 2.3 `locales/{es,en}/manualFarm.json:110`: Decision 4 texts.
- [x] 2.4 `ManualFarmModal.test.tsx`: move the `parseLocaleNumber` suite (line 1155) to `parseFormNumber` with Decision 1's table; the typed `"1.200,5"` (line 90) becomes `"1200.5"` with its expected value 1200.5; the message at line 441 becomes "Escribe un número, por ejemplo 1200.5".

## 3. Template text
Files: apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 3.1 Decision 5: `uploadTemplate.examples.productionQuantity`, `uploadTemplate.examples.area` and `uploadTemplate.hints.number` in both locales.

## 4. Fixtures and template tests
Files: apps/web/src/test/fixtures/upload-templates/*.xlsx, apps/web/src/test/fixtures/upload-examples/**, apps/web/public/files/examples/**, apps/web/src/utils/uploadTemplate.test.ts

- [x] 4.1 Decision 6: update row 3's production quantity and area cells of `m1-upload-file-template-{es,en}.xlsx` with openpyxl (from `apps/api`: `uv run python -I <script>` with the script kept in the scratchpad, never in the repo), keeping styles; then from the repo root `uv run --directory apps/api python -I ../web/scripts/generate-upload-examples.py`. Check `git status`: only template and example fixtures change (KML/Shapefile in `public/files/examples/` only if the script rewrites them identically, which leaves git clean).
- [x] 4.2 `uploadTemplate.test.ts`: **regression guard** that a custom `number` field without example gets `Número (decimales con punto: 1.5)` / `Number (decimal point: 1.5)` in row 3 (add beside "adds a required custom field after its predecessor, with a hint", `uploadTemplate.test.ts:113-127`). Mutant: `--find 'decimales con punto: 1.5' --replace 'decimales: 1.5'` in `src/locales/es/common.json` → red. The existing "has the static template's rows 1 to 3" test (`uploadTemplate.test.ts:88-104`) and `resultsExport.test.ts:324-340` must pass against the updated fixtures (they are the guards of 4.1).

## 5. Verify
Files: (none written)

- [ ] 5.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test`. From `apps/api`: `uv run pytest tests/modules/farms/test_upload_examples.py`. All green.
- [x] 5.2 Run the mutants of 1.2 and 4.2 with `falsify.mjs` and record that each turns its test red.
