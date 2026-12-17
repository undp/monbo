One change, one commit. Web only: run tests from `apps/web` with `pnpm exec vitest run <path>`.
Groups 1, 2 and 3 write disjoint files; group 4 writes test files only.

## 1. Coverage helper and texts

Files: apps/web/src/utils/productionCoverage.ts, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 1.1 Create `apps/web/src/utils/productionCoverage.ts` with `ProductionCoverage`, `productionCoverage` and `productionCoverageText` as in design.md D1, keeping these lines literally (the mutants below target them): `if (!category?.temporal) return null;`, `if (productionEnd <= periodEnd) return null;`, `Number(day.slice(0, 4)) * 12`, `months: Math.max(1, months)`. Never build a `Date` from a day.
- [x] 1.2 `productionCoverageText`: for `incomplete`, `t("reportGeneration:productionCoverage:incomplete", { count: months, coverageEnd, productionEnd })` with both days through `shortFormatDateByLanguage(day, language)`; for `unknown`, `t("reportGeneration:productionCoverage:unknown")`.
- [x] 1.3 Add the top-level block `"productionCoverage"` with `incomplete_one`, `incomplete_other` and `unknown` to `locales/es/reportGeneration.json` and `locales/en/reportGeneration.json`, texts as in design.md D6, as its own block at the end of each file (other EUDR units add blocks to the same files).

## 2. Report rendering

Files: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report/styles.ts

- [x] 2.1 `styles.ts`: add `coverageNote` (`fontSize: 9`, `marginTop: 3`), `coverageNoteIncomplete` (`color: "#8A5300"`, `fontWeight: 500`) and `coverageNoteUnknown` (`color: "#000000"`, `opacity: 0.6`), as in design.md D5.
- [x] 2.2 `sections.tsx`: `LayerResultRow` gets optional `coverage?: ProductionCoverage | null` and `language: string`. Wrap the current row in an outer `View` (`wrap={false}`) and, when `coverage` is set, render one `Text` with `productionCoverageText(coverage, t, language)` **below** the row (after the chip in reading order), styled per kind.
- [x] 2.3 `FarmSheetPage` and `MapPage`: compute `productionCoverage(layer.map.periodEnd, farm.productionPeriod.end, layer.category)` per layer and pass it with `language`. Leave `layerResult`, `classifyFarmInCategory`, `layerPeriod` and the categories-without-findings count untouched (design.md D4).

## 3. Spec

Files: openspec/changes/report-coverage-vs-production/specs/category-report/spec.md

- [x] 3.1 Already written by the planner; the coder only checks it matches the implementation and archives it (`openspec archive report-coverage-vs-production`).

## 4. Tests

Files: apps/web/src/utils/productionCoverage.test.ts, apps/web/src/utils/report.test.tsx

- [x] 4.1 New `apps/web/src/utils/productionCoverage.test.ts` (**fix tripwires**: red pre-change, the module doesn't exist), with `makeCategory()` (temporal) unless stated:
  - `("2023-12-31", "2025-06-15")` → `{ kind: "incomplete", months: 18, coverageEnd: "2023-12-31", productionEnd: "2025-06-15" }`. Mutant: `--file apps/web/src/utils/productionCoverage.ts --find "Number(day.slice(0, 4)) * 12" --replace "Number(day.slice(0, 4)) * 11" --test apps/web/src/utils/productionCoverage.test.ts` → red.
  - `("2023-12-31", "2023-12-31")` and `("2023-12-31", "2023-06-30")` → `null`. Mutant: `--find "if (productionEnd <= periodEnd) return null;" --replace "if (productionEnd < periodEnd) return null;"` → red.
  - `("2023-12-31", "2024-01-01")` → months 1; `("2023-12-15", "2023-12-20")` → months 1. Mutant: `--find "months: Math.max(1, months)" --replace "months: months"` → red.
  - `(null, "2025-06-15")` → `{ kind: "unknown" }`; `("2023", "2025-06-15")` → `{ kind: "unknown" }`.
  - A non-temporal category (`makeCategory({ temporal: false })`) with `("2023-12-31", "2025-06-15")` and with `null` → `null`; a `null` category → `null`. Mutant: `--find "if (!category?.temporal) return null;" --replace ""` → red.
  - `productionCoverageText` in es and en (with `createTestI18n` from `@/test/i18n`): 18 months → contains "Cobertura incompleta", "31-12-2023", "15-06-2025", "18 meses" / "Incomplete coverage", "2023-12-31", "2025-06-15", "18 months"; 1 month → "1 mes antes" / "1 month before"; unknown → "no informada por la fuente" / "not reported by the source". Run it under `inTimeZone("America/Bogota")` (`@/test/timeZone`) so a UTC reading would show the day before.
- [x] 4.2 `report.test.tsx`: give `renderReport` an optional `maps` (default `MAPS`), used for `mapsData` and the images. New `describe("a layer's coverage against the production date")` (**fix tripwires**: red pre-change, no line exists), under `inTimeZone("America/Bogota")`, with GFW and TMF at `periodEnd: "2023-12-31"`:
  - farm produced until 2025-06-15 (range 2025-01-01 to 2025-06-15): its sheet contains "Cobertura incompleta" exactly twice and "18 meses"; in English "Incomplete coverage" twice and "18 months". Mutant: `--file apps/web/src/utils/report/sections.tsx --find "farm.productionPeriod.end, layer.category" --replace "farm.productionPeriod.start, layer.category" --test apps/web/src/utils/report.test.tsx` → red (it hits whichever call comes first; if `falsify.mjs` reports it isn't single-site, apply it to each call in turn).
  - farm produced on 2023-12-31: no "Cobertura incompleta" and no "no informada".
  - default `MAPS` (`periodEnd` null): "no informada por la fuente" exactly twice on a sheet (GFW, TMF), not for RUNAP or UPRA.
  - verdict unchanged (**regression guard**, green pre-change): with GFW and TMF at 0 and incomplete coverage, the sheet still reads "LIBRE DE DEFORESTACIÓN" for the deforestation category and the same "x de 3 categorías sin observaciones" as with `periodEnd` past the production end.
  - map page: the GFW map page of the same farm contains "Cobertura incompleta" and "18 meses".
- [x] 4.3 Existing tests in `report.test.tsx` stay green without loosening any assertion (the default fixture now prints the "unknown" line on GFW/TMF rows; it goes after the chip and contains no "SIN DATO").
- [x] 4.4 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm exec vitest run src/utils src/locales` pass. The full gate runs in CI (`GATE_MODE: ci`).
