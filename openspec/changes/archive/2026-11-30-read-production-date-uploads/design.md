## Context

Second of the four changes of EUDR-3 (see `validate-production-period-api/design.md` for the batch and the user's decisions of 2026-11-27: text dates `yyyy-mm-dd` or `dd/mm/yyyy` day first; a separate optional end-date column; the example row shows `dd/mm/aaaa` and `25/11/2024`).

Current state (opened 2026-11-27):

- `apps/web/src/utils/excel.ts:223-230` `readExcel` reads with `cellDates: true`, so a date cell arrives as a `Date`. `:1024-1028` turns it into `toISOString()` (UTC instant of local midnight). Text cells are kept as written (#188).
- `excel.ts:575-600` `headerKeywordsMappings` (headers are matched exactly per line, `getHeaderKey` `:603-609`). `:617-636` `TEMPLATE_COLUMNS` (also the exports' column order). `:640-650` `GeoAttributeKey`. `:670-735` `geoAttributeMappings`. `:787-865` `validateRows` (row number = index + 4, messages `common:parseFileError:*`). It is also the manual form's validator through `validateData` (`ManualFarmModalForm.ts:210`).
- `apps/web/src/utils/geoFile.ts:148-152` `cleanValue`. `:193-195` `DATA_KEYS` derives from `geoAttributeMappings`. `:215-260` `geoFeaturesToFarmRows` builds rows and per-feature errors (`common:geoFile:mandatoryAttributeMissing`, `...AS_TEXT`).
- `apps/web/src/components/page/uploadData/GeoFileFieldsHelp.tsx:57-64` lists every `geoAttributeMappings` key with `common:geoFile:help:fields:<key>`. `uploadSources.ts:503` uses the same keys.
- The API's geo import returns date fields as `isoformat()` (`apps/api/app/modules/farms/geo_import.py:263-274`): the example Shapefile gives `FECHA_PROD` `2025-02-14` (checked 2026-11-27).
- Templates `apps/web/public/files/m1-upload-file-template{,-geo}-{es,en}.xlsx`: one sheet "Plantilla"; row 1 marks mandatory columns (`OBLIGATORIO`/`MANDATORY`, empty for optional); row 2 headers; row 3 example (not read: `parseExcelData` skips it, `excel.ts:903-905`). C3 is a date cell. No merged cells, data validations or conditional formats (checked with openpyxl 3.1.5).
- `apps/web/src/utils/excelTemplates.test.ts:22-39` `FARM_ROW` follows the template's column order.

## Goals / Non-Goals

**Goals:** every upload source sends `productionDate` and `productionDateEnd` as `yyyy-MM-dd` or reports the row; #188 closed (day-first text); optional end column/attribute; templates and in-app docs show the format.

**Non-Goals:** the manual form (change 3); report, exports and `FarmData` consumers (change 4); the example files under `public/files/examples/` (they keep a single date and are the "older file" case).

## Decisions

1. **One reader**, `apps/web/src/utils/productionDate.ts`:
   - `readProductionDay(value: unknown): string | null` returns `yyyy-MM-dd` or null.
   - A valid `Date` gives `format(value, "yyyy-MM-dd")`, its local day: SheetJS builds date cells at local midnight, as `excelTemplates.test.ts:119-128` shows.
   - A string is trimmed and matched in order:
     - `ISO_DAY` `^(\d{4})-(\d{2})-(\d{2})$`.
     - `DAY_FIRST` `^(\d{1,2})\/(\d{1,2})\/(\d{4})$`, unpacked literally as `const [, day, month, year] = dayFirst`.
     - `DATE_TIME` `^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$`. Without a zone it takes the date part. With a zone it gives `format(new Date(value), "yyyy-MM-dd")`, the instant's local day, as `dates.ts` reads it today.
   - Each candidate goes through `const calendarDay = (year: number, month: number, day: number) => { const date = new Date(year, month - 1, day); return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? format(date, "yyyy-MM-dd") : null; }`, which rejects 31/02.
   - Anything else (numbers included) gives null.
   - Rejected: `parse` from date-fns with patterns, which is lenient with extra text and needs a reference date. Also rejected: reading by language, which the user ruled out.
2. **Normalization keeps the raw value when invalid**, so the row problem can quote it. In `loadExcelFileFarmsData`, `:1024-1028` becomes a loop over `["productionDate", "productionDateEnd"]` that runs `newRow[key] = readProductionDay(value) ?? String(value)` when the value is not null. `geoFeaturesToFarmRows` does the same after reading `DATA_KEYS`.
3. **Checks.**
   - `validateRows` adds, after the mandatory check: an invalid start (`common:parseFileError:invalidProductionDate`, `{row, value}`), an invalid end (`invalidProductionDateEnd`), and `if (start && end && end < start)` (`productionDateRange`, `{row}`). The comparison works on strings because both are `yyyy-MM-dd`.
   - `geoFeaturesToFarmRows` pushes the same three checks into the feature's `errors` with `common:geoFile:invalidProductionDate` / `invalidProductionDateEnd` / `productionDateRange` (`{feature, value}`, `...AS_TEXT` like `mandatoryAttributeMissing`).
   - Messages name the formats in the user's language: `dd/mm/aaaa o aaaa-mm-dd` (es) and `dd/mm/yyyy or yyyy-mm-dd` (en).
4. **End column and attribute.**
   - `headerKeywordsMappings.productionDateEnd = ["fecha producción fin", "production end date"]`.
   - `TEMPLATE_COLUMNS` gets `"productionDateEnd"` right after `"productionDate"`, and `GeoAttributeKey` gets it too.
   - `geoAttributeMappings.productionDateEnd = { geoFile: "productionDateEnd", shapefile: "FECHA_FIN", aliases: [], mandatory: false }`, with the help field label in `common.json`.
   - It is never mandatory: a missing column means a single date. `FarmRow` gets `productionDateEnd?: string | null`, and its `productionDate` comment says `yyyy-MM-dd`.
5. **Templates** are edited once with a throwaway openpyxl script, run with `uv run --project apps/api python <scratch script>` (openpyxl 3.1.5 is an API dependency) and not committed. For each of the 4 files:
   - `insert_cols(4)`, then shift `column_dimensions` widths one column right; D takes C's width.
   - D2 = `Fecha producción fin` / `Production end date`, with C2's style. D1 stays empty (optional).
   - C3 = text `dd/mm/aaaa\n25/11/2024` (es) / `dd/mm/yyyy\n25/11/2024` (en), with number format `@`.
   - D3 = `dd/mm/aaaa\n(solo si es un rango)` / `dd/mm/yyyy\n(only for a range)`, with C3's style.
   - Rejected: SheetJS write, whose community build drops cell styles.
6. **In-app docs**:
   - `apps/web/src/content/documentation/{es,en}/upload.md:34-35` add `productionDateEnd · FECHA_FIN` to the optional attributes, plus one sentence with the two formats and "day first".
   - `common:geoFile:help:notes` gets the same sentence.
   - These are web content, not `docs/`.

API contract: N/A in this change (the rows already match `InputFarmData` of change 1). Data shape: rows in `DataContext`, no storage.

**Size.** About 17 files (above the 15 guideline), justified: the 4 template binaries and the 4 locale/doc files are each one mechanical edit of the same decision, and splitting them from the reader would leave templates whose new column nothing reads.

## Hazards (Step 2b)

- `excel.ts`: the date cell's UTC shift west of UTC (fixed in 31a4dc1 and #187 for display). The new reader must build days from local fields: test in the three `TIME_ZONES`. `TEMPLATE_COLUMNS` is also the export order (`resultsExport.ts:61-83`), so change 4 must write the new column.
- `geoFile.ts`: a new `geoAttributeMappings` key shows up in the help panel and in the missing-data message (`uploadSources.ts:503`), and needs its `common:geoFile:help:fields:*` key in es and en, or locale parity (`src/locales/locales.test.ts`) fails.
- Templates: `excelTemplates.test.ts:22-39` builds a row by column position, so `FARM_ROW` must get the new D value. The API's `tests/modules/farms/test_upload_examples.py` reads the example files, not the templates (no hazard).
- `common.json` es/en: locale parity. The `reportGeneration.json` conflicts named in the orchestration are not touched here.
- `FarmRow.ts`, `productionDate.ts`: no known hazard (new or comment-only).
- `upload.md` es/en: no known hazard.

## Signal tracing

The row problem is a signal. **Emitter:** `validateRows` / `geoFeaturesToFarmRows` (`rowProblems[].errors`). **Consumer:** the upload list, which marks the row and blocks the upload (`farm-upload` "Rows with problems are marked in the list", unchanged mechanism). **State change:** the source is not uploadable. **External record:** the message shown to the user. Nothing is logged: no farm data in usage events.

## Risks / Trade-offs

- [A user in English types `03/05/2024` meaning 5 March] → it is read as 3 May. Accepted by the user's decision; the template's example and the error messages say "dd/mm".
- [A geo file whose date field is a number or another format] → it becomes a row problem with the value quoted, never a silent date.
