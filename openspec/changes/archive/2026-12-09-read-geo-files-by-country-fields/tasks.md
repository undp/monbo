First change of the batch (CAMPOS-5, undp/monbo#241). Groups 1–3 write disjoint files; group 4 only runs commands. Run `pnpm exec vitest run <path>` from `apps/web` for each test file. Test fields: `defaultUploadFields` (`src/test/uploadFields.ts`) and `makeCustomField` (`src/test/factories.ts:284`); CO's test config = the default fields plus the custom text field `cert_rfa` labelled "Certificación RFA" / "RFA certification". Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`.

## 1. Shared recognition and value checks

Files: apps/web/src/utils/geoAttributes.ts, apps/web/src/utils/geoAttributes.test.ts, apps/web/src/utils/excel.ts, apps/web/src/utils/fieldValues.ts, apps/web/src/utils/fieldValues.test.ts

- [x] 1.1 Create `utils/geoAttributes.ts`: move `GeoAttributeKey`, `GeoAttributeNames`, `geoAttributeMappings`, `geoAttributeAcceptedNames` from `excel.ts`; add the six document keys (design decision 1); `excel.ts` re-exports the four names.
- [x] 1.2 Add `GeoColumn`, `geoAttributeColumns(fields)` and `geoColumnName(column, fields, t, language)` (design decisions 1 and 4).
- [x] 1.3 Move `readCustomValue`, `CustomValue`, `echoed` (as `echoFieldValue`) and their constants from `excel.ts` to `fieldValues.ts`, exported; `excel.ts` imports them unchanged in behavior.
- [x] 1.4 Test `geoAttributes.test.ts` (regression guard): `geoAttributeColumns(defaultUploadFields)` and `geoAttributeColumns(null)` give the same core/builtin columns, names and required flags as today's mappings (no custom, none of region/association/documents required). Mutant: `--find 'required: field.required' --replace 'required: true'` in the builtin branch.
- [x] 1.5 Test: CO's config → a column `attr:cert_rfa` with names `["cert_rfa", "certificación rfa", "rfa certification"]`, `shapefile` `CERT_RFA`; disabled custom fields and a disabled `region` give no column; a relabelled `association` ("Cooperativa") accepts `cooperativa`. Fix tripwire (no such function before 1.2). Mutant: drop the custom branch.
- [x] 1.6 Test: a custom field with key `cultivo` and label "Producer name" keeps none of the fixed names (`cultivo`, `producer name`), only the free ones. Mutant: remove the "already claimed" filter.
- [x] 1.7 Test `fieldValues.test.ts`: `readCustomValue` keeps the Excel reader's cases (number es/en formats, date, link, text 501 chars, value > 2048). Regression guard; mutant: swap the es/en number patterns.

## 2. Reader and sources

Files: apps/web/src/utils/geoFile.ts, apps/web/src/utils/geoFile.test.ts, apps/web/src/utils/rowProblems.ts, apps/web/src/utils/uploadSources.ts, apps/web/src/utils/uploadSources.test.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 i18n (es and en): `geoFile:invalidFieldValue`, `geoFile:fieldTooLong`, `geoFile:help:customNote`, `geoFile:help:fields:documents` (design, i18n).
- [x] 2.2 `geoFeaturesToFarmRows(..., fields = null)` per design decision 3 (normalized names, disabled builtins dropped, documents consolidated, custom values to `attributes`, missing and value errors); `RowProblems.missing: string[]`.
- [x] 2.3 `withAttributeRows` passes `fields`; `sourceMissing` orders by `geoAttributeColumns(source.readWith)`; `sourceProblem` names columns with `geoColumnName` (design decision 4).
- [x] 2.4 Test `geoFile.test.ts` (fix tripwire): a GeoJSON feature with `cert_rfa: "RFA-123"` → `attributes: { cert_rfa: "RFA-123" }`. Mutant: skip custom columns in the row loop.
- [x] 2.5 Test: a Shapefile feature with `CERT_RFA` → same `attributes`; and by the label "Certificación RFA" with extra spaces. Mutant: key `cleanProperties` by the raw name.
- [x] 2.6 Test: CO requires `cert_rfa`; the second feature lacks it → its `missing` is `["attr:cert_rfa"]`, its error is `mandatoryAttributeMissing` with `cert_rfa / CERT_RFA` (es and en), the first feature has no problems. Fix tripwire. Mutant: `required: false` for custom columns.
- [x] 2.7 Test: custom values: `"1200.5"` in a number field → `1200.5` in es; `"abc"` → `invalidFieldValue` naming the label and the value; `javascript:alert(1)` in a link → invalid; `"31/02/2024"` in a date → invalid; an optional empty one → no `attributes`, no problem. Mutant: drop the `toNumberIfMachineFormatted` call for custom numbers.
- [x] 2.8 Test: `region` disabled → no `region` key even with `region: "Cauca"`; `region` required and missing → missing `region`. Mutant: ignore `enabled` for builtins.
- [x] 2.9 Test: documents: `documentUrl1` + `DOC2_URL` → two documents (name `""` when absent); `documents` required with no link → missing `documentUrl1`. Mutant: skip the consolidation.
- [x] 2.10 Test (regression guard): with `defaultUploadFields` and with `null`, the existing cases of `geoFile.test.ts` (Monbo export re-upload, Shapefile names, template headers, first name with a value, KML name as id, dates) give the same rows and problems as before, and no row has `attributes`. Mutant: always set `attributes: {}`.
- [x] 2.11 Test `uploadSources.test.ts`: a geo source read with CO's fields whose 2 features lack `cert_rfa` → `isMissingData` true, `sourceMissing` lists `attr:cert_rfa` with 2 features, `sourceProblem` names "certificación rfa", and `rowMark` is `warn`; deleting both rows makes it uploadable. Mutant: filter `sourceMissing` by `DATA_KEYS`.

## 3. Help panel

Files: apps/web/src/components/page/uploadData/GeoFileFieldsHelp.tsx, apps/web/src/components/page/uploadData/GeoFileFieldsHelp.test.tsx

- [x] 3.1 `GeoFileFieldsHelp` lists `id`, the country's columns and `country` per design decision 5, with the custom-field note.
- [x] 3.2 Test (fix tripwire, `useUploadFields` fed through a DataContext from `makeDataContext`, `src/test/renderWithData.tsx:12`): CO requires `cert_rfa` → a row "Certificación RFA *" with `cert_rfa` and `CERT_RFA`, and the note; `association` disabled → no "Asociación" row. Mutant: list `Object.keys(geoAttributeMappings)` as before.
- [x] 3.3 Test (regression guard): with the default fields, the rows and stars equal today's (producer, dates, quantity, unit and crop starred) plus the documents row. Mutant: star every row.

## 4. Checks

Files: (none: commands only)

- [ ] 4.1 From `apps/web`: `pnpm test`, `pnpm exec tsc --noEmit`, `pnpm run lint`.
