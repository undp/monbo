## Context

"finca"/"fincas" appears in five Spanish namespaces (counted with `grep -ci finca`):
`common.json` 17 lines, `admin.json` 27, `manualFarm.json` 18, `methodology.json` 1
(`:4`), `polygonValidation.json` 1 (`:66`). One line of `common.json`
(`uploadTemplate.columns.farmCoordinates`, `:350`) is changed by
`upload-header-coordenadas-parcela`, which runs first.

Every occurrence is the common noun with "la"/"una"/"esta"/"cada"/"las"/"tus", or a
capitalized title ("Finca agregada manualmente", `common.json:183`). "parcela" has the same
gender and plural, so a word-for-word swap with matching case keeps every sentence
grammatical.

`src/locales/locales.test.ts` checks key parity between `en` and `es`
(`:5-6` comment); it reads every namespace from disk (`:8-15`).

Tests that assert Spanish strings containing "finca" (UI text, not file names):

- `utils/uploadSources.test.ts:90, 175, 200, 321, 481, 568, 576, 582`
- `utils/excel.test.ts:263`
- `utils/geoFile.test.ts:226, 336`
- `utils/geoFileJoin.test.ts:232`
- `components/page/uploadData/FarmsUploadStep.test.tsx:397, 402, 415`
- `components/page/uploadData/GeoFileFieldsHelp.test.tsx:51`
- `components/page/uploadData/manualFarm/ManualFarmModal.test.tsx:200, 204, 210, 334, 339, 369, 475, 539, 611, 649, 677`
- `components/page/uploadData/useUploadSources.test.tsx:149, 227, 265`

Test inputs that are only data (file names like "fincas.xlsx", producer "Finca La
Esperanza", KML names "Finca 1", `SearchBar.test.tsx`'s own "Buscar fincas" prop) are not
UI text and stay.

## Goals / Non-Goals

**Goals:** no Spanish UI string says "finca"; the swap stays grammatical.

**Non-Goals:**

- English strings ("farm" stays).
- "polígono"/"punto" in the report and results.
- The in-app documentation (`parcela-in-spanish-in-app-docs`) and `docs/`.
- Code identifiers and i18n keys (`manualFarm`, `farmDetails`, …): keys are not shown.
- Labels a country set in the admin (`fields.json` on the share): those are data.

## Decisions

### 1. A swap with matching case, reviewed line by line

`finca` → `parcela`, `fincas` → `parcelas`, `Finca` → `Parcela`, `Fincas` → `Parcelas`.
The coder reads each changed line once after the swap; no rewording beyond the noun.
**Rejected:** rewording sentences while at it. That's a copy review nobody asked for, and
it hides the noun change in a noisier diff.

### 2. A guard test in `locales.test.ts`

A new `it` asserts that no value in any `es` namespace matches `/\bfincas?\b/i`. It's the
cheapest way to keep a future string from bringing the word back, and it fails with the
offending key. **Rejected:** a lint rule (no lint setup for JSON locales today).

## Data shape / API contract / cross-stack wiring

N/A: text only, no shape, route or wiring changes.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/locales/es/common.json` | Swapping inside an `{{interpolation}}` or a key name breaks i18n | keys like `manualFarm`, `farmCount_one` (`:171-172`); only values change |
| `src/locales/es/admin.json` | Long help texts; a partial swap leaves mixed vocabulary | 27 lines (`:109-578`) |
| `src/locales/es/manualFarm.json` | Accessible names used by tests (`role dialog/region name`) | `ManualFarmModal.test.tsx:200, 334` |
| `src/locales/es/methodology.json`, `polygonValidation.json` | One line each; none known | — |
| `src/locales/locales.test.ts` | Parity test must keep passing | `:5-6` |
| Tests listed in Context | Assert exact Spanish strings | Context list |

## Risks / Trade-offs

- [A country's custom labels still say "finca"] → out of the code's reach; admins edit
  them in `/admin`. Noted in the PR.

## Signal tracing

N/A: no signal is introduced.
