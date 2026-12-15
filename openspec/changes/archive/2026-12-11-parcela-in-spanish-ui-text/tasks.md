Group 1 writes only `src/locales/es/`; group 2 writes only tests. They are disjoint.

## 1. Spanish locales

Files: apps/web/src/locales/es/common.json, apps/web/src/locales/es/admin.json, apps/web/src/locales/es/manualFarm.json, apps/web/src/locales/es/methodology.json, apps/web/src/locales/es/polygonValidation.json

- [x] 1.1 In the five files, replace in **values only** `finca` → `parcela`, `fincas` → `parcelas`, `Finca` → `Parcela`, `Fincas` → `Parcelas` (whole words). Never touch a key or an `{{interpolation}}`. Done: `grep -rniw "fincas\?" apps/web/src/locales/es` prints nothing.
- [x] 1.2 Read every changed line once and confirm it is grammatical (articles and agreement already match: both nouns are feminine). Reword nothing else.

## 2. Tests

Files: apps/web/src/locales/locales.test.ts, apps/web/src/utils/uploadSources.test.ts, apps/web/src/utils/excel.test.ts, apps/web/src/utils/geoFile.test.ts, apps/web/src/utils/geoFileJoin.test.ts, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx, apps/web/src/components/page/uploadData/GeoFileFieldsHelp.test.tsx, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx, apps/web/src/components/page/uploadData/useUploadSources.test.tsx

- [x] 2.1 **Fix tripwire** (`locales.test.ts`): a new `it` that walks every string value of every `es` namespace and expects none to match `/\bfincas?\b/i`, reporting the offending key. Red before 1.1.
  Mutant: `falsify.mjs --file apps/web/src/locales/es/common.json --find 'al menos una parcela.' --replace 'al menos una finca.'`
- [x] 2.2 **Regression guard** (`locales.test.ts`): the English namespaces still say "farm" where they did: `en/manualFarm.json`'s `addTitle` is "Add a farm manually" (read from disk like the rest of the file).
  Mutant: `--file apps/web/src/locales/en/manualFarm.json --find '"Add a farm manually"' --replace '"Add a plot manually"'`
- [x] 2.3 Update the Spanish UI strings asserted at the lines listed in `design.md` → Context, with the same swap. Leave data inputs ("fincas.xlsx", "fincas.geojson", "Finca La Esperanza", "Finca 1", "Finca Sol", `SearchBar.test.tsx`'s "Buscar fincas") as they are.
- [x] 2.4 **Fix tripwire** (`FarmsUploadStep.test.tsx:397-402`, updated in 2.3): the empty footer reads "Sube o dibuja al menos una parcela.". Red before 1.1.
  Mutant: same as 2.1.
- [x] 2.5 **Fix tripwire** (`ManualFarmModal.test.tsx:200`, updated in 2.3): the dialog is named "Agregar parcela manualmente".
  Mutant: `--file apps/web/src/locales/es/manualFarm.json --find '"Agregar parcela manualmente"' --replace '"Agregar finca manualmente"'`
- [x] 2.6 Run `pnpm exec vitest run` from `apps/web` (whole suite: Spanish strings are asserted in many files). Done: green. Any other failure that quotes "finca" is a missed UI assertion: update it the same way.

## Must not

- Change English strings, i18n keys or code identifiers.
- Touch `src/content/documentation/` (next change) or `docs/`.
