Groups 1–3 write disjoint source files. Group 4 writes test files only. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`. Intermediate type errors in files of later changes (`report`, `tables-exports`) are expected; only the batch's final tree must be green.

## 1. Template and Excel reader

Files: apps/web/src/utils/uploadTemplate.ts, apps/web/src/utils/excel.ts, apps/web/src/utils/uploadFields.ts

- [x] 1.1 `uploadTemplate.ts` (design D1):
  - `CORE_MANDATORY_COLUMNS = ["producerName"]`;
  - in `templateColumns`, a builtin's columns are marked from `field.required` (both columns of `production`);
  - a core multi-column field is marked from `coreMandatory`, with documents never marked. Write the multi-column mark exactly as `field.id === "documents" ? false : coreMandatory.has(column)`;
  - a disabled `productionDate` hides the end-date column too (the API already reports it disabled, so this is only a guard).
- [x] 1.2 `uploadFields.ts`: add `pairedMissingColumns(row: Record<string, unknown>): TemplateColumn[]` (design D2). Write the quantity rule with the literal `if (filled(row.productionQuantity) && !filled(row.productionQuantityUnit)) missing.push("productionQuantityUnit");` and the date rule with `if (filled(row.productionDateEnd) && !filled(row.productionDate)) missing.push("productionDate");`, where `filled` treats `null`, `undefined` and blank text as empty. Keep the file free of `xlsx`/`exceljs` imports.
- [x] 1.3 `excel.ts` (design D1):
  - `mandatoryColumns(null, variant)` returns `EXCEL_MANDATORY_HEADERS` for `coordinates` and `GEO_FILE_EXCEL_MANDATORY_HEADERS` for `geo`;
  - with fields, it pushes `FIELD_COLUMNS[field.id]` of each enabled required builtin, and no `documents` case;
  - `mandatoryHeaders` / `fieldColumns` split on "custom, `region` or `association`" instead of `mandatoryCoreColumns`;
  - each row adds `pairedMissingColumns(newRow)` as `mandatoryDataMissing` errors (named by the fixed header, as `validateRows` does).
- [x] 1.4 `excel.ts` (design D4): when no header maps to `productionDate`, set `exampleIsFarm` from the row-3 ID cell. It is a farm when it is filled and its normalized text is none of `common:uploadTemplate:examples:id` / `:idGeo` in `es` and `en`. Write the guard exactly as `const idLooksLikeFarm = !dateHeader && !!idHeader && isFarmId(exampleRow?.[idHeader]);`.

## 2. Geo reader and examples

Files: apps/web/src/utils/geoAttributes.ts, apps/web/src/utils/geoFile.ts, apps/web/src/utils/countryFiles.ts

- [x] 2.1 `geoAttributes.ts` (design D3): move `productionDate`, `productionDateEnd`, `productionQuantity`, `productionQuantityUnit` and `cropType` out of `CORE_COLUMNS` into a field-driven loop.
  - `required` is `field ? field.enabled && field.required : geoAttributeMappings[key].mandatory`; a disabled field's columns go to `hidden`;
  - documents are always read and never required;
  - `geoColumnName` keeps the help names.
  - Write the required expression with the literal `field ? field.enabled && field.required : geoAttributeMappings[key].mandatory`.
- [x] 2.2 `geoFile.ts`: add `pairedMissingColumns(row)` to `missingColumns`, deduplicated (`geoFile.ts:337-346`), so the feature lacks the unit or the start date.
- [x] 2.3 `countryFiles.ts`:
  - `geojsonFeature` writes `productionDate`, `productionQuantity` + `productionQuantityUnit` and `cropType` only when their field is enabled (a missing field counts as enabled, as `builtinEnabled` does);
  - extend `builtinEnabled`'s id type to the four ids;
  - `mustFillEveryFarm` drops its `documents` case (documents can't be required).

## 3. Manual form

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts

- [x] 3.1 Make `DEFAULT_FORM_FIELDS` the default configuration with the new kinds. `formLayout` places the four production fields from their flags: a disabled one is skipped, the end date goes under the start date in the same section only while both are enabled, and documents always close the optional section, never required (design D5). Write the production item's requirement with the literal `required: field.required` inside the `field.id === "production"` branch.
- [x] 3.2 `validateManualFarm` (design D5):
  - require what `formLayout` requires (replace `MANDATORY_FIELDS`), and run the quantity's number checks only when one is typed;
  - mark `pairedMissingColumns` as `required`;
  - send `null` for a disabled or empty optional value;
  - read `documents` as always enabled;
  - pass the required fixed columns to `validateData` instead of `EXCEL_MANDATORY_HEADERS`.
  - With `fields = null`, it must behave exactly as today.

## 4. Tests

Files: apps/web/src/utils/uploadTemplate.test.ts, apps/web/src/utils/uploadFieldsReader.test.ts, apps/web/src/utils/excel.test.ts, apps/web/src/utils/geoAttributes.test.ts, apps/web/src/utils/geoFile.test.ts, apps/web/src/utils/countryFiles.test.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts, apps/web/src/utils/uploadFields.test.ts

- [x] 4.1 `uploadTemplate.test.ts`:
  - **fix tripwire** "Optional and disabled production fields" (spec scenario), red before. Mutant: `--file src/utils/uploadTemplate.ts --find 'export const CORE_MANDATORY_COLUMNS: readonly TemplateColumn[] = [' --replace 'export const CORE_MANDATORY_COLUMNS: readonly TemplateColumn[] = ["cropType",'`;
  - **fix tripwire** "The documents are never marked": a hand-made fields list whose `documents` has `required: true` gives no mark on any document column. It is red before, when documents were marked from `field.required`. Mutant: `--file src/utils/uploadTemplate.ts --find 'field.id === "documents" ? false : coreMandatory.has(column)' --replace 'field.id === "documents" ? field.required && column === "documentUrl1" : coreMandatory.has(column)'`.
  - The default-fixture comparison (`:74-86`) must stay green unchanged.
- [x] 4.2 `uploadFields.test.ts`: unit tests of `pairedMissingColumns` (quantity without unit, unit without quantity → `[]`, end without start, both blank → `[]`). **Fix tripwires** (new helper). Mutant: `--file src/utils/uploadFields.ts --find 'if (filled(row.productionQuantity) && !filled(row.productionQuantityUnit)) missing.push("productionQuantityUnit");' --replace ''`. The parity tests (`:18-22`) stay unchanged.
- [x] 4.3 `uploadFieldsReader.test.ts`:
  - `mandatoryColumns` with `production` optional (no quantity/unit), with `production` required (both columns), and with `cropType` disabled;
  - the spec scenarios "An Excel from the default template under a country without production", "Optional production data left empty" and "A quantity without its unit" (**fix tripwires**, red before);
  - the existing `mandatoryColumns` parity tests (`:409-421`) stay unchanged (**regression guards**).
- [x] 4.4 `excel.test.ts`, next to the row-3 tests (`:431-452`):
  - **fix tripwire** "A farm on row 3 without a production date column", red before. Mutant: `--file src/utils/excel.ts --find 'const idLooksLikeFarm = !dateHeader && !!idHeader && isFarmId(exampleRow?.[idHeader]);' --replace 'const idLooksLikeFarm = false;'`;
  - **regression guard** "The example row without a production date column" (no notice), green before. Mutant: `--find 'const idLooksLikeFarm = !dateHeader && !!idHeader && isFarmId(exampleRow?.[idHeader]);' --replace 'const idLooksLikeFarm = !dateHeader && !!idHeader;'`.
- [x] 4.5 `geoAttributes.test.ts`: the production columns' `required` follows the fields (optional, disabled → hidden), and falls back to `geoAttributeMappings` with `null` fields (**regression guard**). Mutant: `--file src/utils/geoAttributes.ts --find 'field ? field.enabled && field.required : geoAttributeMappings[key].mandatory' --replace 'geoAttributeMappings[key].mandatory'`. The reserved-names fixture check (`:172`) stays green.
- [x] 4.6 `geoFile.test.ts`: spec scenarios "A country without production data" (Shapefile with only `PRODUCTOR`: no missing data) and "Documents in a geo file" (no document → no missing attribute), plus a feature with `CANTIDAD` and no `UNIDAD` lacking the unit (**fix tripwires**, red before).
- [x] 4.7 `countryFiles.test.ts`: with `production` and `cropType` disabled, the GeoJSON example has no `productionQuantity`, `productionQuantityUnit` or `cropType` properties, and the Excel example has no such columns (**fix tripwire**, red before). The default-configuration example comparisons stay unchanged.
- [x] 4.8 `ManualFarmModalForm.test.ts`:
  - spec scenarios "A country without production data", "Optional crop type left empty" (sent `cropType: null`) and "A quantity without its unit" (**fix tripwires**);
  - `formLayout(null, false)` equals today's layout (**regression guard**). Mutant: `--file src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts --find 'required: field.required' --replace 'required: false'`.
  - Update `:268`'s `kind === "core"` helper as needed.
  - Done when `pnpm exec vitest run` passes on these eight files.
