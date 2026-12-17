Groups 1 and 2 are disjoint (API vs web). Group 3 depends on group 1's fixture copy.
Every test here is a **regression guard**: the behaviour already exists in the base
branch, so each one is green before and after; falsify each with its named mutant on the
post-change tree (`falsify.mjs --find … --replace …`), then restore.

## 1. API: the web copy of the regression results

Files: apps/api/tests/regression/pipeline.py, apps/api/tests/regression/generate.py, apps/web/src/test/fixtures/regressionResults.json

- [x] 1.1 In `pipeline.py`, add `WEB_FIXTURE_PATH`, found from the repository root like `TEMPLATE_PATH` in `test_regression.py:35-44` (`apps/web/src/test/fixtures/regressionResults.json`), `None` when `apps/web` is absent. Done when importing it from the API container layout (no `apps/web`) gives `None` instead of raising.
- [x] 1.2 In `generate.py`'s `main`, after writing `EXPECTED_PATH`, write the same `results` object (indented 2, `ensure_ascii=False`, trailing newline) to `WEB_FIXTURE_PATH` when it is not `None`. Done when the function body writes both files from one `real` object.
- [x] 1.3 Create `apps/web/src/test/fixtures/regressionResults.json` from the current `expected_results.json` (its `results` key, same formatting as 1.2). Do not run `generate.py` (it needs LFS and would rewrite the Excel). Done when `json.load` of both gives equal objects.

## 2. API: acceptance test

Files: apps/api/tests/regression/test_acceptance.py

- [x] 2.1 Create `test_acceptance.py` with a module docstring that quotes the reconciled table of `design.md` (API column) and says why it exists: it states each case's meaning, so a regenerated `expected_results.json` that flips one fails here.
- [x] 2.2 One module-scoped fixture runs `run_pipeline(read_farm_rows())` on `FIXTURE_MAPS_ROOT` (as `test_regression.py:104-111`), and one calls `POST /farms/parse?locale=es` on the rows (for `areaEstimated`).
- [x] 2.3 Tests, each naming its cases in the test id or message:
  - F01, F02, F04, F08: GFW (`"0"`) and TMF (`"1"`) ratios `> 0`. Mutant: `--find "return min(1.0, max(0.0, float(loss_area / geometry.area)))" --replace "return 0.0"` in `apps/api/app/modules/layer_analysis/helpers.py` → red.
  - F03: GFW, TMF and IDEAM (`"3"`) exactly `0`.
  - F09: every layer `None`.
  - F07: area `< 900` m² and `> 0`.
  - F04: point, area `40000.0`, `areaEstimated` false; F05: point, area `40000.0`, `areaEstimated` true. Mutant: `--find "DEFAULT_POINT_AREA_HECTARES = 4.0" --replace "DEFAULT_POINT_AREA_HECTARES = 1.0"` in `apps/api/app/config/constants.py` → red.
  - Country alerts: exactly F01–F03 `outside_declared_country` detected `EC`, F05–F07 detected `CR`, F09 detected `PE`, F08 `crosses_border` with `otherCountries == ["EC"]`, none for F04; all with `declaredCountry == "CO"`. Mutant: `--find "\"type\": \"crosses_border\"," --replace "\"type\": \"outside_declared_country\","` in `apps/api/app/modules/polygons_validation/country.py` → red.
  - F10: `NOT_VALID` and one `invalid_geometry` inconsistency whose reason starts with `Self-intersection`.
- [x] 2.4 `test_web_fixture_matches_expected_results`: skipped when `WEB_FIXTURE_PATH` is `None` (same reason text as the template test), otherwise asserts the copy equals `expected_results()["results"]`, with a message that names `uv run python -m tests.regression.generate`. Mutant: change one float in the copy → red.
- [x] 2.5 From `apps/api`: `uv run pytest tests/regression`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app` pass.

## 3. Web: the report of the ten farms

Files: apps/web/src/utils/reportAcceptance.test.tsx

- [x] 3.1 Create `reportAcceptance.test.tsx` next to `report.tsx`. Build the props from `@/test/fixtures/regressionResults.json` as `design.md` decision 3 says: farms F01–F09 (`makeFarm`/`makePolygonFarm` with the fixture's type and area, `productionPeriod` 2025-01-15, `country: "CO"`, F05 `areaEstimated: true`), F10 as a `ReportExcludedFarm` with its `invalid_geometry` inconsistency from the fixture, results with `makeMapResults` for selection A (layers 0, 1 and 3) and selection B (0 and 1), one render each, the fixture's `countryAlerts`, `makeCategory({ thresholdPercentage: 0 })`, maps GFW/TMF/IDEAM from `makeMap` with the values cited in decision 3, and `setRuntimeConfig(makeRuntimeConfig({ deforestationThresholdPercentage: 0 }))` in `beforeEach`.
- [x] 3.2 Assert per farm sheet (`pagesText`, anchored to the "Veredicto de la parcela" block so a layer row can't satisfy it): the verdict chip and sentence of both columns of the table. Selection A: F01, F02, F04, F08 "REQUIERE VERIFICACIÓN"; F03 "SIN PÉRDIDA DETECTADA"; F05, F06, F07, F09 "SIN DATO", F07's sentence naming IDEAM as not computed and "No evaluable a 30 m en GFW, TMF.". Selection B: F05 and F06 "SIN PÉRDIDA DETECTADA", F07 "NO EVALUABLE" with "No evaluable a 30 m en GFW, TMF.", the rest as in A. Mutant: `--find "return area < scale.pixelSize ** 2 ? scale.pixelSize : null;" --replace "return null;"` in `apps/web/src/utils/layerResults.ts` → F07 red.
- [x] 3.3 Assert the country alert line of each sheet as in the table, and none on F04. Mutant: `--find "[alert.declaredCountry, ...alert.otherCountries]" --replace "alert.otherCountries"` in `apps/web/src/utils/countryAlerts.ts` → F08 red.
- [x] 3.4 Assert F05's "Área supuesta: 4 ha, no declarada" and its absence on F04; F10 has no sheet and the excluded-farms page lists it with "El polígono se cruza consigo mismo". Mutant: `--find "reason.kind === \"geometry\"" --replace "false"` in `apps/web/src/utils/analysisExclusions.ts` → F10 red.
- [x] 3.5 Report-wide: GFW and TMF rows show "2021–2023"; every page names the analysis ID; the methodology names the Monbo version from the runtime config.
- [x] 3.6 English smoke (selection B): F07 "NOT ASSESSABLE", F09 "Outside the declared country (detected: PE)".
- [x] 3.7 From `apps/web`: `pnpm exec vitest run src/utils/reportAcceptance.test.tsx`, `pnpm exec tsc --noEmit`, `pnpm run lint` pass.

## 4. The Excel's "Casos" sheet

Files: apps/api/tests/regression/regression_farms.xlsx

- [x] 4.1 With a throwaway `openpyxl` script (not committed), rewrite column D ("Comportamiento esperado") of the "Casos" sheet, rows F01–F10, with the reconciled table of `design.md` in Spanish, and fix column C where it is stale (F05: "la app usa 4 ha por defecto", F10: no longer "el análisis igual devuelve un valor"). Leave the other sheets untouched. Done when `test_excel_is_still_a_valid_upload_file` and `test_regression.py` still pass and reading the sheet shows no "1 ha" and no "libre de deforestación".
