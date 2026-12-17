## Context

Fourth of the four changes of EUDR-3. The batch and the user's decisions are in
`validate-production-period-api/design.md`. After change 1, `FarmData` carries
`productionPeriod: {start, end}` (`yyyy-mm-dd` strings in `schema.d.ts`). After change 2,
`TEMPLATE_COLUMNS` has `productionDateEnd` right after `productionDate`.

Current state (opened 2026-11-27):

- `apps/web/src/utils/report/sections.tsx:391-398`: `DataItem` with `reportGeneration:attributes:productionDate` and `shortFormatDateByLanguage(farm.productionDate, language)`.
- `apps/web/src/utils/resultsExport.ts`: `:58-84` `farmToTemplateRow` builds a `Record<TemplateColumn, Cell>`, `:63` `productionDate: calendarDay(...)`. `:91-96` `loadTemplateHeaderRows` cuts the template's header rows to `TEMPLATE_COLUMNS` by position, so the new template column D lines up.
- `apps/web/src/utils/download.ts:29-52` `getRowCommonDataAsObject`, `:41` `productionDate`.
- `apps/web/src/utils/dates.ts`
  - `:6-11` `DATE_ONLY` and `toCalendarDate` read a `yyyy-MM-dd` value as its local day.
  - `:13-21` `shortFormatDateByLanguage`.
  - `:24-28` `calendarDay`, used only by `resultsExport.ts` and `download.ts`.
- `apps/web/src/locales/{es,en}/reportGeneration.json:84` `attributes.productionDate`.
- `apps/web/src/test/factories.ts:21` `makeFarm` sets `productionDate`.

## Goals / Non-Goals

**Goals:** the sheet and both exports show and write the period; the round trip export → upload keeps the period; the web type-checks.

**Non-Goals:** comparing the period with layer coverage, which is EUDR-4 (undp/monbo#196) and reads `productionPeriod.end`. Other report sections are not touched (the orchestration lists `sections.tsx` conflicts with EUDR-2/4/5/6/7/10, so the edit stays inside the farm sheet's `DataItem`).

## Decisions

1. **Formatting.**
   - Add `formatProductionPeriod(period: { start: string; end: string }, language: string, t: TFunction): string` in `dates.ts`. It returns `shortFormatDateByLanguage(start, language)` when `start === end`. Otherwise it returns `t("reportGeneration:attributes:productionPeriodRange", { start: <short start>, end: <short end> })`.
   - The new key's text is `"{{start}} a {{end}}"` in es and `"{{start}} to {{end}}"` in en, in its own small block to limit conflicts with the other EUDR units.
   - Rejected: hardcoding " a "/" to ". All user-facing text goes through i18next (CLAUDE.md).
2. **Sheet.** `value={formatProductionPeriod(farm.productionPeriod, language, t)}`. The `common:na` branch goes away, because the contract makes the period required. The label stays "Fecha de producción" / "Production Date".
3. **Excel export.** `productionDate: farm.productionPeriod.start`, `productionDateEnd: farm.productionPeriod.end !== farm.productionPeriod.start ? farm.productionPeriod.end : ""`.
4. **GeoJSON export.** `productionDate: start`, then `...(end !== start ? { productionDateEnd: end } : {})`. The EUDR GeoJSON reads only its own properties (`ProducerName`, `ProducerCountry`, `Area`), so an extra custom property is harmless.
5. **Remove `calendarDay`** and its tests (`dates.test.ts:59-69`). `toCalendarDate` stays, because `shortFormatDateByLanguage` and `longFormatDateByLanguage` use it.
6. **Test data.** `makeFarm` gets `productionPeriod: { start: "2024-11-25", end: "2024-11-25" }`. Every test that overrides `productionDate` on a `FarmData` moves to `productionPeriod`: `resultsExport.test.ts`, `geojson.test.ts`, `report.test.tsx` and any `tsc` names. `FarmRow` fixtures keep `productionDate`.

API contract: consumed, not changed (`FarmData.productionPeriod`, change 1). Data shape: N/A, no storage.

## Hazards (Step 2b)

- `sections.tsx`:
  - Merge conflicts with the other EUDR units. Keep the diff to the one `DataItem`.
  - The day shift west of UTC was fixed in 31a4dc1. `yyyy-MM-dd` keeps going through `toCalendarDate`'s `DATE_ONLY` path; test in `America/Bogota`.
- `resultsExport.ts`: `farmToTemplateRow` must fill every `TemplateColumn` (`tsc` enforces it). "Excel exports can be uploaded again" is covered by `resultsExport.test.ts`. The export from #187 (8cf336d) moved dates to `calendarDay`, and this change replaces that.
- `download.ts`: Monbo's GeoJSON download must upload again as is (`farm-upload` spec). `productionDateEnd` is the geo attribute name that change 2 reads.
- `dates.ts`: removing `calendarDay` must leave no importer (`grep` and `tsc`).
- `reportGeneration.json` es/en: locale parity, plus merge conflicts with the other EUDR units. Use a new key next to `productionDate`.
- `factories.ts`: typed test data; `tsc` lists every test to update.

## Signal tracing

N/A: no new signal.

## Risks / Trade-offs

- [EUDR-4 may want another label for a range ("Período de producción")] → it owns the farm sheet's coverage block. This change keeps the label stable.
