## 1. API: keep the text of mixed-type columns (C1)

Globs: apps/api/app/modules/farms/geo_import.py, apps/api/tests/modules/farms/test_geo_import.py

- [x] 1.1 In `test_geo_import.py`, add `test_a_geojson_column_mixing_numbers_and_text_keeps_the_text`: write by hand (not through `_write`, which can't write mixed types) a GeoJSON of three point features with `"productionQuantity": 1500`, `"productionQuantity": "1.200"` and `"productionQuantity": 1500`, upload it through `_upload("farms.geojson", …)` and assert the second feature's `productionQuantity` is the string `"1.200"`, and the first is `"1500"`. **Fix tripwire**: run it before 1.3 and observe it red (it gets `1.2`).
- [x] 1.2 In the same file, add `test_a_geojson_column_of_numbers_keeps_its_numbers`: three features with `productionQuantity` 1500, 1200.5 and 7 come back as the numbers 1500, 1200.5 and 7. **Regression guard** (green before 1.3).
- [x] 1.3 In `geo_import.py`, add the module constant `JSON_SUBTYPE = "OFSTJSON"` and, in `_read_layer` after `gpd.read_file`, the overlay of design decision 1: `pyogrio.read_info(layer.dataset, layer=layer.name)` for `fields` and `ogr_subtypes`; for the fields whose subtype `== JSON_SUBTYPE`, `pyogrio.raw.read(..., columns=[…], read_geometry=False)` and replace those frame columns with the raw text, except a value that `json.loads` turns into a list or a dict, which keeps the parsed value. Raise `_unreadable()` if the raw read's length differs from the frame's. Done when 1.1 and 1.2 pass, and the rest of `tests/modules/farms/` stays green.
- [x] 1.4 Falsify: `falsify.mjs --file apps/api/app/modules/farms/geo_import.py --find 'JSON_SUBTYPE = "OFSTJSON"' --replace 'JSON_SUBTYPE = "OFSTJSON_OFF"' --test apps/api/tests/modules/farms/test_geo_import.py --expect red` turns 1.1 red. For 1.2: apply the overlay to every column and to every value as text (two edits: `if subtype == JSON_SUBTYPE and name in frame.columns` to `if name in frame.columns`, and `_raw_json_value(value, parsed)` to `str(value)`; one edit alone is vacuous) and observe 1.2 red.

## 2. Web: the spelling with a value wins (C8)

Globs: apps/web/src/utils/geoFile.ts, apps/web/src/utils/geoFile.test.ts

- [x] 2.1 In `geoFile.test.ts`, add tests through `toRows` with `fields` = `defaultUploadFields` plus `makeCustomField({ required: true })` (key `certificac`): (a) feature 1 `{ ...COMPLETE, CERTIFICAC: null, certificac: "RFA-G-101" }` and feature 3 `{ ...COMPLETE, CERTIFICAC: "RFA-G-103", certificac: null }`, as `/farms/import` answers file 06: both rows carry `attributes` `{ certificac: … }` and `rowProblems[*].missing` is empty. **Fix tripwire**: case (a) feature 3 is red before 2.2. (b) A feature with both spellings filled keeps the first one's value. **Regression guard**.
- [x] 2.2 In `cleanProperties` (`geoFile.ts`), skip an entry whose normalized key already holds a value (not `null`/`undefined`): build the map in a loop with `if (cleaned.get(key) != null) continue;` before setting. Done when 2.1 passes and the whole `geoFile.test.ts` stays green (including "uploads a GeoJSON exported by Monbo again with no edits").
- [x] 2.3 Falsify: `falsify.mjs --file apps/web/src/utils/geoFile.ts --find 'if (cleaned.get(key) != null) continue;' --replace '' --test apps/web/src/utils/geoFile.test.ts --expect red` turns 2.1(a) red (adjust the literal to the exact guard written in 2.2).
- [x] 2.4 Add a test that feeds `"1.200"` and the number `1500` in the same column, as the API answers after group 1 (`"1500"` text and `"1.200"` text): `"1500"` becomes 1500 and `"1.200"` is the ambiguous-number error of its feature. **Regression guard** of the web side of C1.

## 3. Web: the notice names up to 3 features

Globs: apps/web/src/utils/uploadSources.ts, apps/web/src/utils/uploadSources.test.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 3.1 Add the keys `farmsUpload.problems.missingDataNamed_one` and `missingDataNamed_other` in `locales/es/common.json` and `locales/en/common.json`, with the texts of design decision 3.
- [x] 3.2 In `uploadSources.ts`, add `const MAX_NAMED_FEATURES = 3`; make `sourceMissing` also return the original indexes of the listed rows that miss data; in `sourceProblem`, when there are at most `MAX_NAMED_FEATURES` of them, use `missingDataNamed` with `features` = each one's `featureLabel(t, geoFile.features[index], attributeRows[index].id)` joined with "; ". Otherwise keep `missingData`.
- [x] 3.3 In `uploadSources.test.ts`, test in Spanish: one feature (position 3, ID `QA-G-103`) missing `certificac` → the exact text of the spec scenario "One feature missing data is named". **Fix tripwire** (red before 3.2). Test that 4 features missing data keep today's message with no names, and that a removed row is neither counted nor named. **Regression guards**.
- [x] 3.4 Falsify: `falsify.mjs --file apps/web/src/utils/uploadSources.ts --find 'const MAX_NAMED_FEATURES = 3' --replace 'const MAX_NAMED_FEATURES = 0' --test apps/web/src/utils/uploadSources.test.ts --expect red` turns 3.3's first test red.

## 4. Checks

Globs: (none: commands only)

- [x] 4.1 From `apps/api`: `uv run pytest tests/modules/farms`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app`, and `uv run python -m app.openapi --check` (the contract must not change).
- [x] 4.2 From `apps/web`: `pnpm exec vitest run src/utils/geoFile.test.ts src/utils/uploadSources.test.ts src/locales/locales.test.ts`, `pnpm exec tsc --noEmit`, `pnpm run lint`.
- [ ] 4.3 Manual check (untestable automatically across the API and the web together): with `pnpm dev`, drop the review's `07_metodo2_geojson_con_errores.geojson` and `06_metodo2_geojson_valido.geojson` for Colombia with a required `certificac`: QA-G-202 shows the ambiguous-number error and file 06 is not rejected for certification.

Groups 1, 2 and 3 write disjoint files.
