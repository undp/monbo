Groups 1, 2 and 3 write disjoint files; group 4 writes generated files and depends on 2; group 5 depends on 2 and 4. Informative only: run them in order.

## 1. Country boundaries data

Files: apps/web/scripts/generate-country-bounds.py, apps/api/app/data/country_boundaries.geojson

- [x] 1.1 Extend `apps/web/scripts/generate-country-bounds.py` (design §1): from the same download, also write `apps/api/app/data/country_boundaries.geojson`: codes matching `^[A-Z]{2}$`, dissolved by code, `shapely.set_precision(…, 1e-4)` then `make_valid` if needed, one feature per code with property `code` only, compact, sorted, trailing newline. The boxes (`countryBounds.json`) must come out byte-identical. Update the header to describe both outputs. Done when: the script runs with the command in its header and `git diff apps/web/src/utils/countryBounds.json` is empty.
- [x] 1.2 Run it and commit the generated GeoJSON as a plain text file (no LFS). Done when: the file is under 2.5 MB, every geometry is valid, and `CO`, `EC`, `PE`, `CR`, `PA` are present. Not automatable as a test (it downloads Natural Earth): the manual check is that run plus task 3.1's loader test over the committed file.

## 2. Detection and contract

Files: apps/api/app/config/constants.py, apps/api/app/modules/polygons_validation/country.py, apps/api/app/modules/polygons_validation/models.py, apps/api/app/modules/polygons_validation/router.py, apps/api/README.md

- [x] 2.1 `app/config/constants.py`: `COUNTRY_BOUNDARIES_PATH` (design §2).
- [x] 2.2 New `app/modules/polygons_validation/country.py`: cached loader (`CountryBoundaries` with prepared geometries and an `STRtree`; a missing file raises), `NOISE_SHARE = 1e-6`, and `get_country_alerts(farms)` following design §3 to the letter, including the two pinned lines `if share > NOISE_SHARE:` and `if declared not in shares:`. Skips farms without `country`, with an empty or invalid polygon, or with a code absent from the file. Docstrings say the borders are approximate (Natural Earth 1:50m) and that there is no tolerance on purpose.
- [x] 2.3 `models.py`: `FarmToValidate`, `OutsideDeclaredCountryAlert`, `CrossesBorderAlert`, `CountryAlert` (discriminated on `type`) and the required `countryAlerts` on `PolygonInconsistenciesResponse` (design §4). No default on `countryAlerts` or `detectedCountry`.
- [x] 2.4 `router.py`: body `list[FarmToValidate]`; keep `country` on the farms that reach the checks; compute `country_alerts = get_country_alerts(...)` and return it as `countryAlerts`. Alerts never enter `all_inconsistencies` or `invalid_farm_ids`. Update the route docstring (step list).
- [x] 2.5 `apps/api/README.md`, section "1. Polygons validation": the `country` field, the two alerts, that they don't invalidate, the approximate borders, and that `tests/regression/parity.py` shows `countryAlerts` as new until the API is deployed.

## 3. API tests

Files: apps/api/tests/modules/test_polygons_validation_country.py

- [x] 3.1 New `tests/modules/test_polygons_validation_country.py`, against the committed boundaries file (no mocks: it's local data):
  - loader: every code matches `^[A-Z]{2}$`, no duplicates, every geometry valid, `CO`, `EC`, `PE`, `CR`, `PA` present;
  - through `TestClient` on `/polygons_validation/validate`, one test per scenario of the delta spec: Peru declared CO (square lon −74.56…−74.55, lat −8.39…−8.38) → `outside_declared_country`, `detectedCountry` `PE`, farm `VALID`; F08's box (lon −76.4432…−76.4405, lat 0.2447…0.2610) declared CO → `crosses_border`, `otherCountries` `["EC"]`, `VALID`; Bogotá (lon −74.08…−74.07, lat 4.60…4.61) declared CO → no alert; the sea (lon −30…−29.99, lat 0…0.01) → `detectedCountry` `null`; a point in Peru declared CO → `PE`; Peru without `country` → `countryAlerts` empty; a self-intersecting bowtie in Peru declared CO → `invalid_geometry`, no alert, 200; two overlapping squares in Peru declared CO → two alerts, one overlap, both `NOT_VALID`; `country` `co` → 422; a code absent from the file (`ZZ`) → no alert;
  - `get_country_alerts` directly: a farm with a sliver under `NOISE_SHARE` in another country gets no alert (build it by intersecting a square with CO's own geometry from the loader, so it is exact).
  - Fix tripwires: new behaviour, so every alert test is red before 2.2–2.4 exist (the "no country" test is a regression guard, green before and after). Minimal mutants, each must turn the named test red:
    - `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file apps/api/app/modules/polygons_validation/country.py --find "if share > NOISE_SHARE:" --replace "if share >= 0:" --test apps/api/tests/modules/test_polygons_validation_country.py` (sliver test and Bogotá test go red: neighbours with share 0 count).
    - `… --file apps/api/app/modules/polygons_validation/country.py --find "if declared not in shares:" --replace "if not shares:" --test apps/api/tests/modules/test_polygons_validation_country.py` (Peru → would report `crosses_border`; red).
    - `… --file apps/api/app/modules/polygons_validation/router.py --find "\"countryAlerts\": country_alerts" --replace "\"countryAlerts\": []" --test apps/api/tests/modules/test_polygons_validation_country.py` (every alert test red). The exact `find` string is the one 2.4 writes; if 2.4 writes the key differently, use its literal line.
- [x] 3.2 Run `uv run pytest tests/modules/test_polygons_validation_country.py tests/modules/test_polygons_validation.py tests/test_openapi.py` from `apps/api`: green. `uv run ruff check .`, `uv run black --check .`, `uv run mypy app`.

## 4. Contracts

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 4.1 `pnpm contracts` from the root. Done when: `uv run python -m app.openapi --check` passes and `schema.d.ts` has `FarmToValidate`, `CountryAlert` members and a required `countryAlerts`. Web type errors from the new required field (test fixtures building `ValidateFarmsResponse`) are fixed in `country-alert-validation-web`, the next change of this batch.

## 5. Regression fixture

Files: apps/api/tests/regression/pipeline.py, apps/api/tests/regression/expected_results.json, apps/api/tests/regression/test_regression.py

- [x] 5.1 `pipeline.py` (design §5): `COUNTRY = "CO"` with its comment updated (the document's declared country; the analysis results don't depend on it); a validation payload built apart from the analysis one with `"country": farm["country"]`; the summary adds `countryAlerts` under `validation` as returned. Update the module docstring of `test_regression.py` if it lists what is pinned.
- [x] 5.2 `uv run python -m tests.regression.generate`. Done when: `git diff --stat` of `expected_results.json` shows only the `validation` section changed, with F08 `crosses_border` (`otherCountries` `["EC"]`), F09 `outside_declared_country` (`PE`), F01–F03 `EC`, F05–F07 `CR`, F04 and F10 without an alert. Anything else moving is a `PLAN CONFLICT:`, never a regeneration.
- [x] 5.3 `uv run pytest tests/regression` green.
