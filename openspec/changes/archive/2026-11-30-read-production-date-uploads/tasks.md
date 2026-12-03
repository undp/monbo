## 1. Reader

Files: apps/web/src/utils/productionDate.ts, apps/web/src/utils/productionDate.test.ts

- [x] 1.1 Create `src/utils/productionDate.ts` with `readProductionDay` and `calendarDay` exactly as design.md decision 1 (the literals `const [, day, month, year] = dayFirst` and `date.getDate() === day` included).
- [x] 1.2 `src/utils/productionDate.test.ts`, `describe.each(TIME_ZONES)` with `inTimeZone`:
  - `05/03/2024` and ` 5/3/2024 ` give `2024-03-05`. `2024-03-05` stays `2024-03-05`. `new Date(2025, 0, 15)`, built inside the test, gives `2025-01-15`. `2025-01-15T00:00:00` gives `2025-01-15`. `new Date(2025, 0, 15).toISOString()` gives `2025-01-15`.
  - `31/02/2024`, `2024-13-01`, `03/25/2024`, `March 2024`, `2024/03/05`, `45000`, `""` and an invalid `Date` give `null`.
  - **Fix tripwire** (red pre-change: the module doesn't exist). Mutants on the post-change tree, each red: `--file apps/web/src/utils/productionDate.ts --find "const [, day, month, year] = dayFirst" --replace "const [, month, day, year] = dayFirst"` and `--find "date.getDate() === day" --replace "true"`, both with `--test src/utils/productionDate.test.ts`.

## 2. Excel and geo file readers

Files: apps/web/src/utils/excel.ts, apps/web/src/utils/geoFile.ts, apps/web/src/interfaces/FarmRow.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 `excel.ts`: add `productionDateEnd` to `headerKeywordsMappings`, `TEMPLATE_COLUMNS` (after `productionDate`), `GeoAttributeKey` and `geoAttributeMappings` (design decision 4). Replace `:1024-1028` with the normalization loop of decision 2 (literal `newRow[key] = readProductionDay(value) ?? String(value)`). Add the three checks to `validateRows` (decision 3, literal `if (start && end && end < start)`).
- [x] 2.2 `geoFile.ts`: normalize both dates in `geoFeaturesToFarmRows` and push the three per-feature errors (decision 3).
- [x] 2.3 `FarmRow.ts`: `productionDateEnd?: string | null`; comment both as `yyyy-MM-dd` after reading.
- [x] 2.4 `common.json` es/en: `parseFileError.invalidProductionDate`, `parseFileError.invalidProductionDateEnd`, `parseFileError.productionDateRange`; `geoFile.invalidProductionDate`, `geoFile.invalidProductionDateEnd`, `geoFile.productionDateRange`; `geoFile.help.fields.productionDateEnd`; the formats sentence in `geoFile.help.notes`. Spanish uses tuteo; each message quotes `{{value}}` and names `dd/mm/aaaa o aaaa-mm-dd` (es) / `dd/mm/yyyy or yyyy-mm-dd` (en).

## 3. Templates and in-app documentation

Files: apps/web/public/files/m1-upload-file-template-es.xlsx, apps/web/public/files/m1-upload-file-template-en.xlsx, apps/web/public/files/m1-upload-file-template-geo-es.xlsx, apps/web/public/files/m1-upload-file-template-geo-en.xlsx, apps/web/src/content/documentation/es/upload.md, apps/web/src/content/documentation/en/upload.md

- [x] 3.1 Edit the 4 templates with the openpyxl script of design decision 5. Write the script in the session's scratchpad, never in the repo. Check afterwards with openpyxl that D2 is the new header, D1 is empty, C3/D3 hold the example texts, and the other headers moved one column right unchanged.
- [x] 3.2 `upload.md` es/en: the end-date attribute and the formats sentence (decision 6).

## 4. Tests

Globs: apps/web/src/utils/excelTemplates.test.ts, apps/web/src/utils/excel.test.ts, apps/web/src/utils/geoFile.test.ts

Groups 1, 2, 3 and 4 write disjoint files.

- [x] 4.1 `excelTemplates.test.ts`:
  - Add the end-date value to `FARM_ROW` in position D, and expect `productionDateEnd` in "maps every column".
  - "Maps every column" expects `productionDate` to be the `yyyy-MM-dd` of `PRODUCTION_DATE`, not an ISO instant.
  - Each locale's template has D2 = the new header, an empty D1, and C3 containing `dd/mm/aaaa` (es) / `dd/mm/yyyy` (en) and `25/11/2024`. **Fix tripwire** (red pre-change).
- [x] 4.2 `excelTemplates.test.ts`, in the `TIME_ZONES` describe:
  - The text cell `05/03/2024` in C4 of the Spanish template gives `data[0].productionDate === "2024-03-05"`. This is the #188 fix tripwire: red pre-change, where it stays `05/03/2024`. Mutant: `--file apps/web/src/utils/excel.ts --find "newRow[key] = readProductionDay(value) ?? String(value)" --replace "newRow[key] = String(value)" --test src/utils/excelTemplates.test.ts`, red.
  - D4 `2024-06-30` with C4 `2024-01-01` gives `productionDateEnd === "2024-06-30"` and no error messages.
  - C4 `03/25/2024` gives one error message containing `4`, `03/25/2024` and `dd/mm/aaaa`.
  - Update "is the day of a date cell" / "is the day of a text cell" to assert the sent day (`2025-01-15`) as well as the display.
- [x] 4.3 `excel.test.ts` (`validateRows`): an invalid end date, and an end before its start, each give their message with the row number. **Fix tripwire**. Mutant: `--file apps/web/src/utils/excel.ts --find "end < start" --replace "false" --test src/utils/excel.test.ts`, red.
- [x] 4.4 Add a test for a sheet whose headers lack "Fecha producción fin", built with `XLSX.utils.aoa_to_sheet` in the old column order, in `excelTemplates.test.ts`. It must give a single date and no error. **Regression guard**, falsified by the mutant `--find "productionDateEnd: [\"fecha producción fin\", \"production end date\"]" --replace "productionDateEnd: [\"fecha producción\", \"production end date\"]"` on `excel.ts`, which steals the start column (red).
- [x] 4.5 `geoFile.test.ts`:
  - A feature with `FECHA_PROD` `2024-01-01` and `FECHA_FIN` `30/06/2024` gives a row with both days.
  - A feature with `productionDate` `2025-01-15T00:00:00` gives `2025-01-15`.
  - A feature with `productionDate` `15/13/2024` gives an error quoting the value.
  - A feature with its end before its start gives the range error.
  - **Fix tripwires** (red pre-change).
- [x] 4.6 From `apps/web`, `pnpm exec vitest run` on the touched test files and `src/locales/locales.test.ts` passes. `pnpm exec tsc --noEmit` may still fail in `resultsExport.ts`, `download.ts` and `report/sections.tsx` until change 4. That is expected: list them in the report and fix nothing there.
