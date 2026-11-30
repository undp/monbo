Groups 1 and 2 are API-only, group 3 is the generated contract, group 4 is web-only. Groups 1, 2
and 4 are mutually disjoint; group 3 writes only generated files.

Tripwires run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`
using the `--find`/`--replace` pairs below. Fix tripwires must be seen red before the fix.

## 1. API: flag farms with holes

Globs: apps/api/app/modules/polygons_validation/**, apps/api/tests/modules/test_polygons_validation.py

- [x] 1.1 Fix tripwire tests first, in `apps/api/tests/modules/test_polygons_validation.py`, and see them red: (a) a polygon farm with one hole gets one `polygon_with_holes` inconsistency with `data == {"holes": 1}` and is `NOT_VALID`; (b) a MultiPolygon farm with one hole in each of two parts gets one inconsistency with `holes == 2`; (c) a farm inside another farm's hole: the outer farm gets `polygon_with_holes`, and no `overlap` is reported for the pair.
- [x] 1.2 Rewrite `test_farm_with_a_hole_and_two_parts_is_valid` (`:466-473`) to the new rule (`polygon_with_holes` with `holes == 1`, no `invalid_geometry`, `NOT_VALID`), renaming it, and add a regression guard: a farm of two separate parts without holes gets no geometry inconsistency and is `VALID`.
- [x] 1.3 In `polygons_validation/models.py`, add `PolygonWithHolesInconsistencyData(holes: int)` and `PolygonWithHolesInconsistency` (`type: Literal["polygon_with_holes"]`), and add it to the `PolygonInconsistency` union.
- [x] 1.4 In `polygons_validation/helpers.py`, add a `count_holes(geometry) -> int` helper written as `sum(len(part.interiors) for part in parts)` over a `Polygon`'s own part or each part of a `MultiPolygon` (0 for points and empty geometries), and in `get_geometry_inconsistencies`, after the `invalid_geometry` check, `holes = count_holes(polygon)` then `if holes > 0:` append `{"type": "polygon_with_holes", "farmIds": [farm.id], "data": {"holes": holes}}`. Update the docstring. Don't touch `detect_overlaps`.
- [x] 1.5 Falsify: `--find "if holes > 0:" --replace "if holes > 1:"` turns 1.1(a) red; `--find "sum(len(part.interiors)" --replace "max(len(part.interiors)"` turns 1.1(b) red; `--find "if holes > 0:" --replace "if holes >= 0:"` turns the 1.2 guard red.

## 2. API: reject open GeoJSON rings

Globs: apps/api/app/utils/farms.py, apps/api/tests/modules/test_polygons_validation.py

- [x] 2.1 Fix tripwire tests first, beside `test_geojson_polygon_with_a_malformed_hole_is_rejected` (`:706`), and see them red: `parse_farm_coordinates_string("GeoJSON", "Polygon", ...)` raises `ValueError` mentioning "closed" for an open exterior, for an open hole, and for an open ring in one part of a GeoJSON MultiPolygon; and `/farms/parse` (through the existing `_upload_row` helper) answers 400 with "Invalid farm coordinates" for an open GeoJSON exterior.
- [x] 2.2 Regression guard: an open WKT ring (`POLYGON ((0 0, 1 0, 1 1, 0 1))`) still raises `ValueError`, and a closed GeoJSON ring is still accepted (keep or extend the existing tests; no new behaviour).
- [x] 2.3 In `_geojson_polygon` (`apps/api/app/utils/farms.py:177-186`), after parsing each ring, `if ring[0] != ring[-1]:` raise `ValueError("A GeoJSON linear ring must be closed: its last position must equal its first")`. A ring of fewer than 1 position stays handled by the existing errors.
- [x] 2.4 Falsify: `--find "ring[0] != ring[-1]" --replace "ring[0] != ring[0]"` turns 2.1 red.

## 3. Contract

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 3.1 Run `pnpm contracts` from the root; check `uv run python -m app.openapi --check` passes and `PolygonWithHolesInconsistency` appears in both files. Never edit them by hand.

## 4. Web: holes as a geometry error

Globs: apps/web/src/utils/geometryErrors.ts, apps/web/src/utils/geometryErrors.test.ts, apps/web/src/utils/validationResults.test.ts, apps/web/src/components/page/polygonsValidation/**, apps/web/src/locales/es/polygonValidation.json, apps/web/src/locales/en/polygonValidation.json, apps/web/src/interfaces/PolygonValidation.ts

- [x] 4.1 Fix tripwire tests first and see them red: in `utils/geometryErrors.test.ts`, `geometryErrorText` of a `polygon_with_holes` inconsistency returns the `hasHoles` text and `geometryErrorPoint` returns `null` for it (pre-change both throw reading `data.reason`); in `ValidationResultsTable.test.tsx`, a farm with `polygon_with_holes` reads "El polígono tiene huecos" with "Ver error", sits in "Polígonos inconsistentes" and counts in the geometry error card; in `GeometryInconsistencyModal.test.tsx`, its modal shows "Polígono con huecos", no "Mensaje del sistema" and no manual validation control.
- [x] 4.2 Regression guards: in `validationResults.test.ts`, `reconcileManualValidations` does not restore a manual validation on a farm that now has a `polygon_with_holes` inconsistency; in `geometryErrors.test.ts`, a cast inconsistency of an unknown type without `reason` gives the `invalidGeometry` text and no point, and the existing self-intersection cases stay green.
- [x] 4.3 In `utils/geometryErrors.ts`, add a `hasReason(inconsistency)` guard written as `"reason" in (inconsistency.data ?? {})`; `geometryErrorPoint` returns `null` and `geometryErrorText` returns the `invalidGeometry` text when it is false, and `geometryErrorText` has an `if (inconsistency.type === "polygon_with_holes")` branch first returning `t("polygonValidation:results:status:hasHoles")`. Keep the other branches as they are.
- [x] 4.4 Add the keys in both locales: `inconsistenciesTypes.polygon_with_holes` ("Polígono con huecos" / "Polygon with holes") and `results.status.hasHoles` ("El polígono tiene huecos" / "The polygon has holes"). Update the comment in `interfaces/PolygonValidation.ts` listing the union members.
- [x] 4.5 Make sure `GeometryInconsistencyModal.tsx` type-checks with the new member (`pnpm exec tsc --noEmit`) and shows no empty "Mensaje del sistema" for it.
- [x] 4.6 Falsify: `--find 'inconsistency.type === "polygon_with_holes"' --replace 'inconsistency.type === "polygon_with_hole"'` turns the `hasHoles` text test of 4.1 red; `--find '"reason" in (inconsistency.data ?? {})' --replace 'true'` turns the unknown-type guard of 4.2 red; for the reconcile guard, `--find 'type !== "overlap" && farmIds.includes(result.farmId)' --replace 'type === "invalid_geometry" && farmIds.includes(result.farmId)'` turns it red.

## 5. Checks

Files: openspec/changes/flag-farms-with-holes/tasks.md

- [x] 5.1 From `apps/api`: `uv run pytest tests/modules/test_polygons_validation.py tests/test_openapi.py`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app`. From `apps/web`: `pnpm exec vitest run src/utils/geometryErrors.test.ts src/utils/validationResults.test.ts src/components/page/polygonsValidation src/locales`, `pnpm exec tsc --noEmit`, `pnpm run lint`.
- [x] 5.2 Confirm `apps/api/tests/test_numeric_baseline.py` and the regression suite are untouched and green: no number changes in this change.
