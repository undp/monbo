## 1. Report and exports

Files: apps/web/src/utils/dates.ts, apps/web/src/utils/report/sections.tsx, apps/web/src/utils/resultsExport.ts, apps/web/src/utils/download.ts, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 1.1 `dates.ts`: add `formatProductionPeriod` (design decision 1, literal `if (period.start === period.end)` for the single-day branch); remove `calendarDay`.
- [x] 1.2 `reportGeneration.json` es/en: `attributes.productionPeriodRange`.
- [x] 1.3 `sections.tsx`: the farm sheet's production date `DataItem` uses `formatProductionPeriod` (decision 2). Do not touch anything else in the file.
- [x] 1.4 `resultsExport.ts`: `productionDate` and `productionDateEnd` cells (decision 3, literal `farm.productionPeriod.end !== farm.productionPeriod.start ? farm.productionPeriod.end : ""`).
- [x] 1.5 `download.ts`: `productionDate` and the conditional `productionDateEnd` (decision 4).

## 2. Tests

Globs: apps/web/src/test/factories.ts, apps/web/src/utils/**/*.test.ts, apps/web/src/utils/**/*.test.tsx, apps/web/src/components/**/*.test.tsx

Groups 1 and 2 write disjoint files.

- [x] 2.1 `factories.ts`: `productionPeriod` in `makeFarm`. Move every `FarmData` override of `productionDate` to `productionPeriod`, guided by `pnpm exec tsc --noEmit`.
- [x] 2.2 `report.test.tsx` "a farm's production date" (`America/Bogota`):
  - A single day `2025-01-15` reads `Fecha de producción 15-01-2025` / `Production Date 2025-01-15`.
  - A range `2024-01-01`–`2024-06-30` reads `Fecha de producción 01-01-2024 a 30-06-2024` / `Production Date 2024-01-01 to 2024-06-30`. **Fix tripwire**, red pre-change. Mutant: `--file apps/web/src/utils/dates.ts --find "if (period.start === period.end)" --replace "if (true)" --test src/utils/report.test.tsx` → red.
  - Replace the "shown as written" test, whose case no longer exists.
- [x] 2.3 `resultsExport.test.ts`:
  - The template-row tests in `TIME_ZONES` cover a single day (end cell `""`) and a range (both cells).
  - The round trip (export, then upload with `loadExcelFileFarmsData`) of a range gives back `productionDate` and `productionDateEnd`. **Fix tripwire**. Mutant: `--file apps/web/src/utils/resultsExport.ts --find "farm.productionPeriod.end !== farm.productionPeriod.start ? farm.productionPeriod.end : \"\"" --replace "\"\"" --test src/utils/resultsExport.test.ts` → red.
- [x] 2.4 `geojson.test.ts`: a single day gives `productionDate` and no `productionDateEnd` key. A range gives both. **Fix tripwire**.
- [x] 2.5 `dates.test.ts`:
  - Remove the `calendarDay` describe.
  - Add `formatProductionPeriod` in `TIME_ZONES`: single day es/en, and range es/en with a test `t` from `createTestI18n`.
- [ ] 2.6 From `apps/web`, all of these pass: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test`, and the `schema.d.ts` check (`pnpm contracts` leaves no diff).
