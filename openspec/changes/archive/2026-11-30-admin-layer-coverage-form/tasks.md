Order: change 2 of 3, after `layer-coverage-contract` (it needs the regenerated `schema.d.ts`). Tests from
`apps/web`: `pnpm exec vitest run <path>`; `pnpm exec tsc --noEmit`; `pnpm run lint`. All tripwires here are
**fix tripwires** (the fields don't exist in the form pre-change). Mutants run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <a> --replace <b> --test <t>`.

## 1. Form state

Globs: apps/web/src/components/page/admin/layerFormState.ts, apps/web/src/components/page/admin/layerFormState.test.ts

- [x] 1.1 Add the four string fields to `LayerFormValues`; `toFormValues` loads them from the layer (`""` for `null`/new layer).
- [x] 1.2 `toLayerInput` always sends the four keys, trimmed, `null` when empty. Write them as `period_start: values.period_start.trim() || null` (and likewise).
- [x] 1.3 Add `validators.isoDate`, `validators.periodEnd` and `validators.datasetVersion` as in design D3.
- [x] 1.4 Tests in `layerFormState.test.ts`: values round-trip (`toLayerInput(toFormValues(layer))` keeps a stored period and version); empty fields become `null`; `isoDate` accepts `""` and `"2021-01-01"` and rejects `"2023-02-30"`, `"1899-12-31"`, `"2021-1-1"`; `periodEnd` rejects an end before the start and accepts equal dates; `datasetVersion` rejects 101 chars. Mutants: `--file apps/web/src/components/page/admin/layerFormState.ts --find "period_start: values.period_start.trim() || null" --replace "period_start: null"`; `--find "values.period_start > value" --replace "false"`.

## 2. Form UI and texts

Globs: apps/web/src/components/page/admin/LayerForm.tsx, apps/web/src/components/page/admin/AdminLayerPages.test.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 2.1 Add the "coverage and dataset" `Section` (design D1) with the four `FormTextField`s (D3), shown for every category.
- [x] 2.2 Add to both locales: `admin:form:sections:coverage`, `admin:form:coverageHelp`, `admin:form:periodStart`, `admin:form:periodEnd`, `admin:form:datasetVersion`, `admin:form:datasetReleaseDate`, `admin:form:errors:date`, `admin:form:errors:periodStartAfterEnd`, `admin:form:errors:datasetVersionLength`. Spanish (es is the default): "Cobertura y dataset", "Inicio del período", "Fin del período", "Versión del dataset", "Fecha de publicación del dataset".
- [x] 2.3 Tests in `AdminLayerPages.test.tsx` (mocking `@/api/*`): editing GFW and saving sends the typed period and version and `dataset_release_date: null`; a layer with a stored period saved after changing only the pixel size sends the period unchanged; an end before the start shows the error and the save mock is not called. Mutant: `--file apps/web/src/components/page/admin/LayerForm.tsx --find 'name="period_end"' --replace 'name="dataset_version"'` (the period end field disappears, so the error test fails).
- [ ] 2.4 Verify: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` (includes `locales.test.ts`).
