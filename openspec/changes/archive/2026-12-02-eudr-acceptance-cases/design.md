## Context

The ten EUDR test farms are the regression fixture: `apps/api/tests/regression/regression_farms.xlsx`
(first sheet, rows F01–F10, `test_regression.py:71` asserts the ids). `pipeline.py:41`
declares every row as `CO`, the country of the source document. `expected_results.json`
pins, per farm, the area, one ratio per layer of the flat index, the validation statuses,
the inconsistencies and the country alerts (the `countryAlerts` key, added by EUDR-11).

What a reader of the report sees is decided in the web:

- the verdict over the temporal layers: `plotVerdict` (`apps/web/src/utils/plotVerdict.ts:41`)
  through `classifyFarmInCategory` (`apps/web/src/utils/layerResults.ts:165`): any flagged
  layer → flagged; otherwise any unknown → unknown; else ok;
- a farm smaller than a layer's pixel is `unknown` on it (`notAssessableAt`,
  `layerResults.ts:68`), and the report's chip reads "No evaluable" when that is the only
  missing data (`onlyNotAssessable`, `apps/web/src/utils/report/sections.tsx:508`);
- the verdict labels "Sin pérdida detectada", "Requiere verificación", "Sin dato"
  (`apps/web/src/locales/es/reportGeneration.json:163-165`);
- the country alert line `countryAlertText` + `countryAlertNote`
  (`apps/web/src/utils/countryAlerts.ts:17`, `sections.tsx:393`);
- the assumed area "Área supuesta: {{area}} ha, no declarada"
  (`reportGeneration.json`, key `farmSheet:assumedArea`; `sections.tsx:646`);
- a farm with a geometry error is always left out of the analysis
  (`apps/web/src/utils/analysisExclusions.ts:47`) and listed with its reason
  ("El polígono se cruza consigo mismo", `polygonValidation.json:107`).

`ReportDocument` (`apps/web/src/utils/report.tsx:86`) is a pure function of its props, and
`report.test.tsx` already reads its pages through `pdfTree` / `pagesText`
(`apps/web/src/test/pdfTree.ts`).

### The reconciled table

The table in #205 predates D12 (EUDR-12 only adds the GFC2020 mask option to the offline job;
Monbo publishes no forest-2020 layer), D14 (country alerts are non-blocking and worded
"Cruza la frontera (CO, EC)" / "Fuera del país declarado (detectado: PE)") and the
threshold at 0 % (D3). It also ignored IDEAM, which a Colombian analysis includes and which
has no data outside Colombia. Report in Spanish, country CO, deforestation category at 0 %,
"todos los polígonos" analysed, with two layer selections from `apps/api/app/maps/index.json`:
**A**, every Colombian layer (GFW id 0, TMF id 1, IDEAM id 3), what stage 2 analyses when
the user ticks every layer; and **B**, GFW and TMF only, the two columns of the source
document's table.

| Case | Expected with A (GFW, TMF, IDEAM) | Expected with B (GFW, TMF) | Units |
|---|---|---|---|
| All | GFW and TMF read the period "2021–2023"; their rows note that the coverage ends before the production (2025-01-15); IDEAM's period is not reported. The report names its analysis ID and Monbo version. | Same, without IDEAM | EUDR-2, 4, 7 |
| F01 | Requiere verificación · Fuera del país declarado (detectado: EC) | Same | EUDR-5, 11 |
| F02 | Requiere verificación · Fuera del país declarado (detectado: EC) | Same | EUDR-5, 11 |
| F03 | Sin pérdida detectada · Fuera del país declarado (detectado: EC) | Same | EUDR-5, 11 |
| F04 | Requiere verificación · 4 ha declared, no "Área supuesta" · no country alert | Same | EUDR-5, 10 |
| F05 | Sin dato (IDEAM has no data in Costa Rica) · Área supuesta: 4 ha, no declarada · Fuera del país declarado (detectado: CR) | Sin pérdida detectada · Área supuesta: 4 ha, no declarada · same alert | EUDR-10, 5, 11 |
| F06 | Sin dato (IDEAM) · Fuera del país declarado (detectado: CR) | Sin pérdida detectada · same alert | EUDR-5, 11 |
| F07 | Sin dato · "No se pudo calcular en IDEAM…" and "No evaluable a 30 m en GFW, TMF." · Fuera del país declarado (detectado: CR) | No evaluable · "No evaluable a 30 m en GFW, TMF." · same alert | EUDR-6, 11 |
| F08 | Requiere verificación · Cruza la frontera (CO, EC) | Same | EUDR-5, 11 |
| F09 | Sin dato · Fuera del país declarado (detectado: PE) | Same | EUDR-11 |
| F10 | Left out of the analysis, no sheet, listed with "El polígono se cruza consigo mismo" | Same | EUDR-8 |

F07 with A follows the category-report scenario "Missing data and not assessable"
(`openspec/specs/category-report/spec.md:304-307`): IDEAM's `null` is missing data, not a
sub-pixel result, because `layerResult` returns "Sin dato" before it checks the pixel
(`apps/web/src/utils/layerCategories.ts:51-59`), so the chip is "Sin dato" and the sentence
still names GFW and TMF as not assessable.

Rows that #205 expected and that cannot be asserted: F02 and F06 "resultado en capas con
bosque 2020" (D12: no such layer is published); F03's protected-area cross-check (a
follow-up of #192). F06's 10 m MOCUPP layer is Costa Rica's, not in a Colombian report.

## Goals / Non-Goals

**Goals:**

- One place per app that states the table above in assertions a reviewer can read.
- A regenerated `expected_results.json` that changes a case's meaning fails a test, even
  when the numbers were regenerated on purpose.

**Non-Goals:**

- Changing any behaviour, contract or number.
- A browser end-to-end test (Playwright or similar): the repo has none, and the report is
  a pure function already rendered in Vitest.
- The prod/dev verification of the acceptance criterion: it happens after the integration
  branch reaches `dev` (D9 of #192).

## Decisions

1. **Two tests, one per app, sharing one data source.** The API test asserts what the API
   answers (ratios above or at zero, areas, `areaEstimated`, alerts, the geometry error);
   the web test asserts what the report prints. Rejected: replicating the verdict rule in
   Python (a second copy of the rule that decides audit evidence), and a web test that
   mocks the numbers by hand (it would not notice a regenerated fixture).
2. **The web reads a committed copy of the regression results.** `generate.py` writes
   `apps/web/src/test/fixtures/regressionResults.json` with the same `results` object it
   writes to `expected_results.json`, and an API test compares the two. Rejected: the web
   test reading `../api/tests/regression/expected_results.json` directly: CI's `changes`
   job runs the web job only for `apps/web/*` paths (`.github/workflows/ci.yml:74-77`), so
   a regenerated API file would break the next unrelated web PR instead of its own. With the
   copy, the API job (which runs on any `apps/api/*` change) catches the drift, following
   the existing cross-app check of the upload templates (`test_regression.py:35-44`).
3. **The web test builds the report props the way the analysis page does**, from the
   fixture: `farmsData` is F01–F09 (F10 is excluded), `excludedFarms` is F10 with its
   `invalid_geometry` inconsistency, `countryAlerts` are the fixture's, results are layers
   0, 1 and 3 (selection A) or 0 and 1 (selection B), areas come from the fixture, and only F05 has `areaEstimated: true` (the
   API test pins that flag from `/farms/parse`). Maps are built with `makeMap` from the
   values of `apps/api/app/maps/index.json` and the `es` attribute files (aliases
   "GFW 2020-2023", "TMF 2020-2023", "IDEAM 2020-2023"; GFW and TMF with
   `periodStart: "2021-01-01"`, `periodEnd: "2023-12-31"`; `pixelSize: 30`).
4. **The test is in Spanish, with one English smoke check** (F07's "Not assessable" and
   F09's "Outside the declared country (detected: PE)"), since both locales ship.
5. **The Excel's "Casos" sheet is rewritten with the table above**, in Spanish, column
   "Comportamiento esperado" only, through `openpyxl`, the way `generate.py` already saves
   the workbook (`generate.py:123-171`). The "Plantilla" and "Resultados esperados" sheets
   are left untouched.

## Hazards (per file touched)

- `apps/api/tests/regression/generate.py`: it needs the real rasters (`git lfs pull`) and
  rewrites `expected_results.json` and the Excel; running it is not needed for this change
  (the copy is written once from the current `expected_results.json`). Evidence:
  `generate.py:1-18`, CLAUDE.md "Regression suite".
- `apps/api/tests/regression/test_acceptance.py` (new): must not run the real layers (CI has
  no LFS); it uses `FIXTURE_MAPS_ROOT` like `test_regression.py:104-111`.
- `apps/api/tests/regression/regression_farms.xlsx`: `test_excel_is_still_a_valid_upload_file`
  (`test_regression.py:60-71`) compares rows 1–2 of the first sheet with the web template,
  so only the "Casos" sheet may change. Saving with `openpyxl` drops nothing the suite reads
  (`generate.py` already does it).
- `apps/web/src/test/fixtures/regressionResults.json` (new): no known hazard; `tsconfig.json`
  has `resolveJsonModule: true` (`apps/web/tsconfig.json:20`).
- `apps/web/src/utils/reportAcceptance.test.tsx` (new): dates west of UTC shift a production
  date by a day (see `inTimeZone` in `report.test.tsx` and the category-report scenario "A
  text date west of UTC"); the production date here is a plain `YYYY-MM-DD`, read the same
  in every zone. The runtime config is module state: set it in `beforeEach` like
  `report.test.tsx:140-145`, with the deforestation threshold at 0.

## Signal tracing

No new signal: the tests read existing outputs. N/A for the four links.

## Data shape / API contract / cross-stack wiring

N/A: no route, model or contract changes. The JSON copy is test data only.

## Risks / Trade-offs

- [The copy goes stale if someone edits only the web fixture] → the API comparison runs
  whenever `apps/api/*` changes; editing the copy alone shows up as a diff against
  `expected_results.json` the next time the API job runs. Documented in the test's docstring.
- [Colombia's real share may have more layers than the repo's index] → the test states
  the repo's layers; the manual check in dev (acceptance criterion) uses the real share.
